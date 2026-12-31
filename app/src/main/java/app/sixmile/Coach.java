package app.sixmile;

import android.app.ActivityManager;
import android.app.DownloadManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.FileReader;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.RandomAccessFile;

/**
 * The on-device coach model. Android's DownloadManager fetches it, so the download carries on with the
 * screen off or another app in front. The model is kept in memory while questions keep coming and is
 * freed after a minute without one.
 *
 * There is one instance per process, so an activity that is closed and reopened finds the same download
 * and the same loaded model.
 */
final class Coach {
    interface Host {
        void js(String code);
    }

    private static final String ID = "low";
    private static final String URL =
            "https://huggingface.co/bartowski/SmolLM2-360M-Instruct-GGUF/resolve/main/SmolLM2-360M-Instruct-Q4_K_M.gguf";
    private static final String FILE = "model.gguf";
    /** Name in the download folder, before the file is checked and moved into private storage. */
    private static final String INCOMING = "model.gguf.part";
    private static final long MIN_BYTES = 200_000_000L;
    private static final long APPROX_BYTES = 271_000_000L;
    private static final long IDLE_MS = 60_000L;
    private static final int N_CTX = 2048;
    private static final String PREF_DOWNLOAD = "download";

    private static Coach instance;

    static synchronized Coach get(Context ctx) {
        if (instance == null) instance = new Coach(ctx.getApplicationContext());
        return instance;
    }

    private final Context ctx;
    private final File dir;
    private final SharedPreferences prefs;
    private final DownloadManager downloads;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Runnable unloadWhenIdle = this::releaseIfIdle;
    private final Object lock = new Object();
    private volatile Host host;
    private volatile boolean stopGen;
    private volatile boolean generating;
    private boolean watching;
    private long handle;

    private Coach(Context ctx) {
        this.ctx = ctx;
        this.dir = new File(ctx.getFilesDir(), "coach");
        this.prefs = ctx.getSharedPreferences("coach", Context.MODE_PRIVATE);
        this.downloads = (DownloadManager) ctx.getSystemService(Context.DOWNLOAD_SERVICE);
        dir.mkdirs();
        // Files left by earlier versions: the two larger models and unfinished downloads.
        for (String old : new String[]{"model-mid.gguf", "model-mid.gguf.part", "model-high.gguf",
                "model-high.gguf.part", "model.gguf.part", "model.gguf.tmp"}) {
            new File(dir, old).delete();
        }
    }

    void setHost(Host h) {
        host = h;
        watch();
    }

    void clearHost(Host h) {
        if (host == h) host = null;
    }

    private void js(String code) {
        Host h = host;
        if (h != null) h.js(code);
    }

    private File file() {
        return new File(dir, FILE);
    }

    private boolean installed() {
        return file().exists() && file().length() >= MIN_BYTES;
    }

    private File incoming() {
        File ext = ctx.getExternalFilesDir("coach");
        return ext == null ? null : new File(ext, INCOMING);
    }

    private long downloadId() {
        return prefs.getLong(PREF_DOWNLOAD, -1);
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
            boolean busy = downloadId() >= 0;
            if (busy) watch();
            JSONObject o = new JSONObject();
            o.put("cpu", cpuOk());
            o.put("ramMb", totalRamMb());
            o.put("downloading", busy ? ID : "");
            o.put("generating", generating);
            o.put("loaded", handle != 0);
            JSONObject model = new JSONObject();
            model.put("installed", installed());
            o.put("models", new JSONObject().put(ID, model));
            return o.toString();
        } catch (Throwable t) {
            return "{\"cpu\":false,\"models\":{}}";
        }
    }

    /* ---------- download ---------- */

    void download() {
        try {
            synchronized (this) {
                if (downloadId() >= 0 || installed()) return;
                File in = incoming();
                if (in == null) throw new Exception("Storage is not available right now.");
                in.delete();
                // The file is downloaded, then copied into private storage, so it needs room twice for a moment.
                if (dir.getUsableSpace() < 2 * APPROX_BYTES + 100_000_000L)
                    throw new Exception("Not enough free space. Free about 650 MB and try again.");
                DownloadManager.Request r = new DownloadManager.Request(Uri.parse(URL));
                r.setTitle("6 Mile coach model");
                r.setDescription("SmolLM2 360M, 271 MB");
                r.addRequestHeader("User-Agent", "SixMile/1.25");
                r.setDestinationInExternalFilesDir(ctx, "coach", INCOMING);
                r.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE);
                r.setAllowedOverMetered(true);
                r.setAllowedOverRoaming(false);
                prefs.edit().putLong(PREF_DOWNLOAD, downloads.enqueue(r)).commit();
            }
            watch();
        } catch (Throwable t) {
            report(false, t.getMessage() == null ? "The download could not start." : t.getMessage());
        }
    }

    void cancelDownload() {
        long id = downloadId();
        if (id < 0) return;
        end(id, false, "Download cancelled.");
        downloads.remove(id);
    }

    private void report(boolean ok, String err) {
        js("window.onCoachDownload&&window.onCoachDownload(" + ok + "," + JSONObject.quote(err) + ")");
    }

    /** Closes a download once. Returns quietly if something else already closed it. */
    private void end(long id, boolean ok, String err) {
        synchronized (this) {
            if (downloadId() != id) return;
            prefs.edit().remove(PREF_DOWNLOAD).commit();
        }
        report(ok, err);
    }

    /** Follows the running download so the page can show progress, and installs the file when it arrives. */
    private synchronized void watch() {
        if (watching || downloadId() < 0) return;
        watching = true;
        new Thread(() -> {
            while (true) {
                final long id;
                synchronized (this) {
                    id = downloadId();
                    if (id < 0) {
                        watching = false;
                        return;
                    }
                }
                try {
                    poll(id);
                    Thread.sleep(600);
                } catch (Throwable t) {
                    end(id, false, "The download failed. Try again.");
                }
            }
        }, "coach-download").start();
    }

    private void poll(long id) {
        try (Cursor c = downloads.query(new DownloadManager.Query().setFilterById(id))) {
            if (c == null || !c.moveToFirst()) {
                end(id, false, "Download cancelled.");
                return;
            }
            int status = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
            int reason = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_REASON));
            long done = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR));
            long total = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));
            if (status == DownloadManager.STATUS_SUCCESSFUL) {
                install(id);
                return;
            }
            if (status == DownloadManager.STATUS_FAILED) {
                end(id, false, reason == DownloadManager.ERROR_INSUFFICIENT_SPACE
                        ? "Not enough free space for the model."
                        : "The download failed (code " + reason + "). Try again.");
                downloads.remove(id);
                return;
            }
            String wait = "";
            if (status == DownloadManager.STATUS_PAUSED) {
                if (reason == DownloadManager.PAUSED_WAITING_FOR_NETWORK) wait = "a network connection";
                else if (reason == DownloadManager.PAUSED_QUEUED_FOR_WIFI) wait = "Wi-Fi";
                else wait = "the server";
            }
            js("window.onCoachProgress&&window.onCoachProgress(" + Math.max(0, done) + ","
                    + (total > 0 ? total : APPROX_BYTES) + "," + JSONObject.quote(wait) + ")");
        }
    }

    private void install(long id) {
        String err = "";
        File tmp = new File(dir, "model.gguf.tmp");
        try {
            File in = incoming();
            if (in == null || in.length() < MIN_BYTES) throw new Exception("The download stopped early. Try again.");
            try (RandomAccessFile f = new RandomAccessFile(in, "r")) {
                byte[] magic = new byte[4];
                f.readFully(magic);
                if (magic[0] != 'G' || magic[1] != 'G' || magic[2] != 'U' || magic[3] != 'F')
                    throw new Exception("The downloaded file is not a model.");
            }
            try (InputStream from = new FileInputStream(in); OutputStream to = new FileOutputStream(tmp)) {
                byte[] buf = new byte[1 << 20];
                int n;
                while ((n = from.read(buf)) > 0) to.write(buf, 0, n);
            }
            if (downloadId() != id) {   // cancelled while copying
                tmp.delete();
                return;
            }
            if (!tmp.renameTo(file())) throw new Exception("Could not save the model.");
        } catch (Throwable t) {
            tmp.delete();
            err = t.getMessage() == null ? "Could not save the model." : t.getMessage();
        }
        end(id, err.isEmpty(), err);
        downloads.remove(id);   // also deletes the copy in the download folder
    }

    /* ---------- memory ---------- */

    void delete() {
        stopGen = true;
        new Thread(() -> {
            synchronized (lock) {
                free();
                file().delete();
            }
            js("window.onCoachDeleted&&window.onCoachDeleted()");
        }, "coach-delete").start();
    }

    private void free() {
        if (handle != 0) {
            CoachLib.free(handle);
            handle = 0;
        }
    }

    /** Frees the model unless it is answering right now. */
    void releaseIfIdle() {
        new Thread(() -> {
            synchronized (lock) {
                if (!generating) free();
            }
        }, "coach-release").start();
    }

    void stop() {
        stopGen = true;
    }

    /** Runs one chat-formatted prompt and streams text to window.onCoachToken. Ends with window.onCoachDone. */
    void ask(final String prompt, final int maxTokens, final float temp) {
        if (!installed()) {
            js("window.onCoachDone&&window.onCoachDone(-3)");
            return;
        }
        if (generating) {
            js("window.onCoachDone&&window.onCoachDone(-9)");
            return;
        }
        generating = true;
        stopGen = false;
        main.removeCallbacks(unloadWhenIdle);
        new Thread(() -> {
            int rc;
            try {
                synchronized (lock) {
                    if (handle == 0) {
                        js("window.onCoachLoading&&window.onCoachLoading()");
                        int th = Math.max(2, Math.min(4, Runtime.getRuntime().availableProcessors() / 2));
                        handle = CoachLib.load(file().getAbsolutePath(), N_CTX, th);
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
            main.removeCallbacks(unloadWhenIdle);
            main.postDelayed(unloadWhenIdle, IDLE_MS);
            js("window.onCoachDone&&window.onCoachDone(" + rc + ")");
        }, "coach-gen").start();
    }

    private void flush(StringBuilder pend) {
        if (pend.length() == 0) return;
        js("window.onCoachToken&&window.onCoachToken(" + JSONObject.quote(pend.toString()) + ")");
        pend.setLength(0);
    }
}
