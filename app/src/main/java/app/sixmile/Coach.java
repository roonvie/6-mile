package app.sixmile;

import android.app.ActivityManager;
import android.content.Context;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileReader;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.RandomAccessFile;
import java.net.HttpURLConnection;
import java.net.URL;

/** Downloads the coach model once, keeps it loaded while in use, and streams generated text to the page. */
final class Coach {
    interface Host {
        void js(String code);

        void keepAwake(boolean on);
    }

    /** The three models the person can choose from. Files come from Hugging Face and are fetched on request. */
    static final class Model {
        final String id, url, file;
        final long minBytes, approxBytes;

        Model(String id, String url, String file, long minBytes, long approxBytes) {
            this.id = id;
            this.url = url;
            this.file = file;
            this.minBytes = minBytes;
            this.approxBytes = approxBytes;
        }
    }

    static final Model[] MODELS = {
            new Model("low", "https://huggingface.co/bartowski/SmolLM2-360M-Instruct-GGUF/resolve/main/SmolLM2-360M-Instruct-Q4_K_M.gguf",
                    "model.gguf", 200_000_000L, 271_000_000L),
            new Model("mid", "https://huggingface.co/bartowski/Qwen_Qwen3-0.6B-GGUF/resolve/main/Qwen_Qwen3-0.6B-Q4_K_M.gguf",
                    "model-mid.gguf", 400_000_000L, 484_000_000L),
            new Model("high", "https://huggingface.co/bartowski/Qwen_Qwen3-1.7B-GGUF/resolve/main/Qwen_Qwen3-1.7B-Q4_K_M.gguf",
                    "model-high.gguf", 1_100_000_000L, 1_280_000_000L)
    };
    private static final int N_CTX = 2048;

    private static Model find(String id) {
        for (Model m : MODELS) if (m.id.equals(id)) return m;
        return null;
    }

    private final Context ctx;
    private final File dir;
    private final Host host;
    private final Object lock = new Object();
    private volatile boolean cancelDownload;
    private volatile boolean stopGen;
    private volatile String downloading = "";
    private volatile boolean generating;
    private long handle;
    private String loadedId = "";

    Coach(Context ctx, Host host) {
        this.ctx = ctx;
        this.dir = new File(ctx.getFilesDir(), "coach");
        this.host = host;
        dir.mkdirs();
    }

    private File file(Model m) {
        return new File(dir, m.file);
    }

    private File part(Model m) {
        return new File(dir, m.file + ".part");
    }

    private long totalRamMb() {
        try {
            ActivityManager am = (ActivityManager) ctx.getSystemService(Context.ACTIVITY_SERVICE);
            ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
            am.getMemoryInfo(mi);
            return mi.totalMem / (1024 * 1024);
        } catch (Throwable t) {
            return 0;
        }
    }

    /** The model needs 64-bit ARM with the dot-product instructions. */
    static boolean cpuOk() {
        try {
            if (!CoachLib.AVAILABLE) return false;
            if (Build.SUPPORTED_64_BIT_ABIS.length == 0) return false;
            try (BufferedReader r = new BufferedReader(new FileReader("/proc/cpuinfo"))) {
                String line;
                while ((line = r.readLine()) != null) {
                    if (line.startsWith("Features") && line.contains("asimddp")) return true;
                }
            }
        } catch (Throwable ignored) {
        }
        return false;
    }

    String state() {
        try {
            JSONObject o = new JSONObject();
            o.put("cpu", cpuOk());
            o.put("ramMb", totalRamMb());
            o.put("cores", Runtime.getRuntime().availableProcessors());
            o.put("downloading", downloading);
            o.put("generating", generating);
            o.put("loaded", handle != 0 ? loadedId : "");
            JSONObject ms = new JSONObject();
            for (Model m : MODELS) {
                JSONObject j = new JSONObject();
                File f = file(m), p = part(m);
                j.put("installed", f.exists() && f.length() >= m.minBytes);
                j.put("part", p.exists() ? p.length() : 0);
                ms.put(m.id, j);
            }
            o.put("models", ms);
            return o.toString();
        } catch (Throwable t) {
            return "{\"cpu\":false,\"models\":{}}";
        }
    }

    void download(String id) {
        final Model m = find(id);
        if (m == null || !downloading.isEmpty()) return;
        downloading = m.id;
        cancelDownload = false;
        host.keepAwake(true);
        new Thread(() -> {
            String err = "";
            boolean ok = false;
            try {
                File p = part(m);
                long have = p.exists() ? p.length() : 0;
                HttpURLConnection c = (HttpURLConnection) new URL(m.url).openConnection();
                c.setConnectTimeout(20000);
                c.setReadTimeout(30000);
                c.setRequestProperty("User-Agent", "SixMile/1.24");
                if (have > 0) c.setRequestProperty("Range", "bytes=" + have + "-");
                int code = c.getResponseCode();
                if (code == 416) {
                    have = p.length();
                } else if (code != 200 && code != 206) {
                    throw new Exception("Server answered " + code);
                }
                if (code == 200) have = 0; // server ignored the range, start over
                long total = code == 416 ? have : have + c.getContentLengthLong();
                if (code != 416) {
                    if (dir.getUsableSpace() < (total - have) + 150_000_000L)
                        throw new Exception("Not enough free space. This model needs about " + (total / 1_000_000L) + " MB.");
                    try (InputStream in = c.getInputStream();
                         RandomAccessFile out = new RandomAccessFile(p, "rw")) {
                        out.setLength(have);
                        out.seek(have);
                        byte[] buf = new byte[64 * 1024];
                        long done = have, lastTick = 0;
                        int n;
                        while ((n = in.read(buf)) > 0) {
                            if (cancelDownload) throw new Exception("cancelled");
                            out.write(buf, 0, n);
                            done += n;
                            long now = System.currentTimeMillis();
                            if (now - lastTick > 400) {
                                lastTick = now;
                                host.js("window.onCoachProgress&&window.onCoachProgress(" + done + "," + total + ")");
                            }
                        }
                    }
                }
                if (p.length() < m.minBytes) throw new Exception("The download stopped early. Try again.");
                // Check the GGUF header before accepting the file.
                try (RandomAccessFile f = new RandomAccessFile(p, "r")) {
                    byte[] magic = new byte[4];
                    f.readFully(magic);
                    if (magic[0] != 'G' || magic[1] != 'G' || magic[2] != 'U' || magic[3] != 'F') {
                        p.delete();
                        throw new Exception("The downloaded file is not a model.");
                    }
                }
                File dst = file(m);
                if (dst.exists()) dst.delete();
                if (!p.renameTo(dst)) throw new Exception("Could not save the model.");
                ok = true;
            } catch (Throwable t) {
                err = "cancelled".equals(t.getMessage()) ? "Download paused." : (t.getMessage() == null ? "Download failed." : t.getMessage());
            }
            downloading = "";
            host.keepAwake(false);
            host.js("window.onCoachDownload&&window.onCoachDownload(" + ok + "," + JSONObject.quote(err) + "," + JSONObject.quote(m.id) + ")");
        }, "coach-download").start();
    }

    void cancelDownload() {
        cancelDownload = true;
    }

    void delete(String id) {
        final Model m = find(id);
        if (m == null) return;
        stopGen = true;
        new Thread(() -> {
            synchronized (lock) {
                if (handle != 0 && m.id.equals(loadedId)) {
                    CoachLib.free(handle);
                    handle = 0;
                    loadedId = "";
                }
            }
            file(m).delete();
            part(m).delete();
            host.js("window.onCoachDeleted&&window.onCoachDeleted(" + JSONObject.quote(m.id) + ")");
        }, "coach-delete").start();
    }

    /** Frees the model when memory is tight, unless it is in use right now. */
    void releaseIfIdle() {
        if (!generating) new Thread(this::release, "coach-release").start();
    }

    void release() {
        synchronized (lock) {
            if (handle != 0) {
                CoachLib.free(handle);
                handle = 0;
                loadedId = "";
            }
        }
    }

    void stop() {
        stopGen = true;
    }

    /** Runs one chat-formatted prompt and streams text to window.onCoachToken. Ends with window.onCoachDone. */
    void ask(final String id, final String prompt, final int maxTokens, final float temp) {
        final Model m = find(id);
        if (m == null) {
            host.js("window.onCoachDone&&window.onCoachDone(-3)");
            return;
        }
        if (generating) {
            host.js("window.onCoachDone&&window.onCoachDone(-9)");
            return;
        }
        generating = true;
        stopGen = false;
        new Thread(() -> {
            int rc;
            try {
                synchronized (lock) {
                    if (handle != 0 && !m.id.equals(loadedId)) {
                        CoachLib.free(handle);
                        handle = 0;
                        loadedId = "";
                    }
                    if (handle == 0) {
                        host.js("window.onCoachLoading&&window.onCoachLoading()");
                        int th = Math.max(2, Math.min(4, Runtime.getRuntime().availableProcessors() / 2));
                        handle = CoachLib.load(file(m).getAbsolutePath(), N_CTX, th);
                        if (handle != 0) loadedId = m.id;
                    }
                    if (handle == 0) {
                        rc = -3;
                    } else {
                        final StringBuilder pend = new StringBuilder();
                        final long[] last = {System.currentTimeMillis()};
                        rc = CoachLib.generate(handle, prompt, maxTokens, temp, piece -> {
                            pend.append(piece);
                            long now = System.currentTimeMillis();
                            if (now - last[0] > 90) {
                                last[0] = now;
                                flush(pend);
                            }
                            return !stopGen;
                        });
                        flush(pend);
                    }
                }
            } catch (Throwable t) {
                rc = -1;
            }
            generating = false;
            host.js("window.onCoachDone&&window.onCoachDone(" + rc + ")");
        }, "coach-gen").start();
    }

    private void flush(StringBuilder pend) {
        if (pend.length() == 0) return;
        host.js("window.onCoachToken&&window.onCoachToken(" + JSONObject.quote(pend.toString()) + ")");
        pend.setLength(0);
    }
}
