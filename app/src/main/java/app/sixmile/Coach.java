package app.sixmile;

import android.os.Build;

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

    static final String MODEL_URL =
            "https://huggingface.co/bartowski/SmolLM2-360M-Instruct-GGUF/resolve/main/SmolLM2-360M-Instruct-Q4_K_M.gguf";
    static final long MIN_BYTES = 200L * 1000 * 1000;
    private static final int N_CTX = 2048;

    private final File dir;
    private final Host host;
    private final Object lock = new Object();
    private volatile boolean cancelDownload;
    private volatile boolean stopGen;
    private volatile boolean downloading;
    private volatile boolean generating;
    private long handle;

    Coach(File filesDir, Host host) {
        this.dir = new File(filesDir, "coach");
        this.host = host;
        dir.mkdirs();
    }

    private File model() {
        return new File(dir, "model.gguf");
    }

    private File part() {
        return new File(dir, "model.part");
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
            File m = model();
            JSONObject o = new JSONObject();
            o.put("cpu", cpuOk());
            o.put("installed", m.exists() && m.length() >= MIN_BYTES);
            o.put("bytes", m.exists() ? m.length() : part().exists() ? part().length() : 0);
            o.put("downloading", downloading);
            o.put("generating", generating);
            o.put("loaded", handle != 0);
            o.put("part", part().exists() ? part().length() : 0);
            return o.toString();
        } catch (Throwable t) {
            return "{\"cpu\":false,\"installed\":false}";
        }
    }

    void download() {
        if (downloading) return;
        downloading = true;
        cancelDownload = false;
        host.keepAwake(true);
        new Thread(() -> {
            String err = "";
            boolean ok = false;
            try {
                File p = part();
                long have = p.exists() ? p.length() : 0;
                HttpURLConnection c = (HttpURLConnection) new URL(MODEL_URL).openConnection();
                c.setConnectTimeout(20000);
                c.setReadTimeout(30000);
                c.setRequestProperty("User-Agent", "SixMile/1.22");
                if (have > 0) c.setRequestProperty("Range", "bytes=" + have + "-");
                int code = c.getResponseCode();
                if (code == 416) {
                    // Whole file already there.
                    have = p.length();
                } else if (code != 200 && code != 206) {
                    throw new Exception("Server answered " + code);
                }
                if (code == 200) have = 0; // server ignored the range, start over
                long total = code == 416 ? have : have + c.getContentLengthLong();
                if (code != 416) {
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
                long size = p.length();
                if (size < MIN_BYTES) throw new Exception("The download stopped early. Try again.");
                // Check the GGUF header before accepting the file.
                try (RandomAccessFile f = new RandomAccessFile(p, "r")) {
                    byte[] magic = new byte[4];
                    f.readFully(magic);
                    if (magic[0] != 'G' || magic[1] != 'G' || magic[2] != 'U' || magic[3] != 'F') {
                        p.delete();
                        throw new Exception("The downloaded file is not a model.");
                    }
                }
                File m = model();
                if (m.exists()) m.delete();
                if (!p.renameTo(m)) throw new Exception("Could not save the model.");
                ok = true;
            } catch (Throwable t) {
                err = "cancelled".equals(t.getMessage()) ? "Download paused." : (t.getMessage() == null ? "Download failed." : t.getMessage());
            }
            downloading = false;
            host.keepAwake(false);
            host.js("window.onCoachDownload&&window.onCoachDownload(" + ok + "," + JSONObject.quote(err) + ")");
        }, "coach-download").start();
    }

    void cancelDownload() {
        cancelDownload = true;
    }

    void delete() {
        stopGen = true;
        new Thread(() -> {
            release();
            model().delete();
            part().delete();
            host.js("window.onCoachDeleted&&window.onCoachDeleted()");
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
            }
        }
    }

    void stop() {
        stopGen = true;
    }

    /** Runs one chat-formatted prompt and streams text to window.onCoachToken. Ends with window.onCoachDone. */
    void ask(final String prompt, final int maxTokens, final float temp) {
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
                    if (handle == 0) {
                        host.js("window.onCoachLoading&&window.onCoachLoading()");
                        int th = Math.max(2, Math.min(4, Runtime.getRuntime().availableProcessors() / 2));
                        handle = CoachLib.load(model().getAbsolutePath(), N_CTX, th);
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
