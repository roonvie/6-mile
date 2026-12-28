package app.sixmile;

import android.app.Activity;
import android.content.ContentValues;
import android.content.ClipData;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Rect;
import android.media.MediaCodec;
import android.media.MediaCodecInfo;
import android.media.MediaFormat;
import android.media.MediaMuxer;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.view.Surface;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceRequest;

import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.util.HashMap;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.Locale;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

public class MainActivity extends Activity {
    private static final int PICK_EXPORT = 1;
    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        web = new WebView(this);
        setContentView(web);

        // Android 15+ draws apps edge to edge. Keep the page clear of the system bars and the keyboard;
        // the window background (same colour as the page) shows behind them.
        web.setOnApplyWindowInsetsListener((v, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets b = insets.getInsets(
                    WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(b.left, b.top, b.right, b.bottom);
                return WindowInsets.CONSUMED;
            }
            v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });

        // Apps that target Android 16 no longer receive onBackPressed(), so back is handled by a callback.
        if (Build.VERSION.SDK_INT >= 33) {
            OnBackInvokedCallback cb = this::handleBack;
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, cb);
        }

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(false);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                // Everything the app needs is bundled; never navigate away.
                return !request.getUrl().toString().startsWith("file:///android_asset/");
            }
        });
        web.addJavascriptInterface(new Bridge(), "Android");

        if (savedInstanceState != null) {
            web.restoreState(savedInstanceState);
        } else {
            web.loadUrl("file:///android_asset/www/index.html");
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        web.saveState(outState);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        handleBack();
    }

    private void handleBack() {
        // Close the full-screen slide viewer first, otherwise leave the app.
        web.evaluateJavascript(
            "(function(){var v=document.getElementById('view');if(v&&v.classList.contains('on')){window.closeViewer&&window.closeViewer();return 'y'}return 'n'})()",
            value -> {
                if (value == null || !value.contains("y")) {
                    finish();
                }
            });
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != PICK_EXPORT) return;
        if (resultCode != RESULT_OK || data == null || data.getData() == null) {
            js("window.onNativeError&&window.onNativeError('cancel');");
            return;
        }
        final Uri uri = data.getData();
        new Thread(() -> readExport(uri)).start();
    }

    private void js(final String code) {
        runOnUiThread(() -> web.evaluateJavascript(code, null));
    }

    private String displayName(Uri uri) {
        String name = "";
        try (Cursor c = getContentResolver().query(uri, null, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                int i = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (i >= 0) name = c.getString(i);
            }
        } catch (Exception ignored) { }
        return name == null ? "" : name;
    }

    private static byte[] readAll(InputStream in) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[65536];
        int n;
        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
        return out.toByteArray();
    }

    /** Reads activities.csv from a Strava zip (or a plain csv) without loading the whole zip into memory. */
    private void readExport(Uri uri) {
        try {
            String name = displayName(uri);
            byte[] data = null, chal = null;
            try (InputStream raw = getContentResolver().openInputStream(uri)) {
                if (raw == null) throw new Exception("read");
                BufferedInputStream in = new BufferedInputStream(raw);
                if (name.toLowerCase(Locale.ROOT).endsWith(".zip")) {
                    ZipInputStream zis = new ZipInputStream(in);
                    ZipEntry e;
                    while ((e = zis.getNextEntry()) != null) {
                        String n = e.getName().toLowerCase(Locale.ROOT);
                        if (e.isDirectory()) continue;
                        if (data == null && (n.equals("activities.csv") || n.endsWith("/activities.csv"))) {
                            data = readAll(zis);
                        } else if (chal == null && (n.equals("global_challenges.csv") || n.endsWith("/global_challenges.csv"))) {
                            chal = readAll(zis);
                        }
                        if (data != null && chal != null) break;
                    }
                    if (data == null) {
                        js("window.onNativeError&&window.onNativeError('noentry');");
                        return;
                    }
                } else {
                    data = readAll(in);
                }
            }
            // Keep a private copy so the activities are still here after the app restarts.
            saveCopy(data);
            saveChal(chal);
            sendToJs(name, data, chal, false);
        } catch (Throwable t) {
            js("window.onNativeError&&window.onNativeError('read');");
        }
    }



    // ---- video export: JS renders frames, this encodes them to H.264 and writes an MP4 ----
    private MediaCodec venc;
    private MediaMuxer vmux;
    private Surface vsurf;
    private File vfile;
    private String vname = "SixMile.mp4";
    private int vw, vh, vfps, vtrack = -1, vout = 0;
    private boolean vmuxStarted = false;
    private final MediaCodec.BufferInfo vinfo = new MediaCodec.BufferInfo();

    // Frames go through a small queue to a worker thread, so the page can draw the next frame
    // while this one is being decoded and encoded. The queue is short, so the page still cannot run far ahead.
    private static final String VSTOP = new String("stop");
    private ArrayBlockingQueue<String> vq;
    private Thread vworker;
    private volatile boolean vfail = false;
    private Bitmap vbmp;
    private Rect vrect;

    private void vstartWorker() {
        vfail = false;
        vq = new ArrayBlockingQueue<>(3);
        final ArrayBlockingQueue<String> q = vq;
        vworker = new Thread(() -> {
            try {
                while (true) {
                    String s = q.take();
                    if (s == VSTOP) break;
                    if (!vfail && !vdrawOne(s)) vfail = true;
                }
            } catch (InterruptedException e) { }
        }, "sixmile-frames");
        vworker.start();
    }

    /** finish=true lets every queued frame be encoded first; false drops them. */
    private void vstopWorker(boolean finish) {
        Thread w = vworker;
        ArrayBlockingQueue<String> q = vq;
        vworker = null;
        if (w == null || q == null) return;
        try {
            if (!finish) q.clear();
            q.put(VSTOP);
            w.join();
        } catch (InterruptedException e) { }
    }

    private boolean vdrawOne(String base64Jpeg) {
        try {
            byte[] jpg = Base64.decode(base64Jpeg, Base64.DEFAULT);
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inMutable = true;
            Bitmap bmp = null;
            if (vbmp != null) {
                o.inBitmap = vbmp;
                try { bmp = BitmapFactory.decodeByteArray(jpg, 0, jpg.length, o); } catch (IllegalArgumentException e) { bmp = null; }
                if (bmp == null) { o.inBitmap = null; vbmp = null; }
            }
            if (bmp == null) bmp = BitmapFactory.decodeByteArray(jpg, 0, jpg.length, o);
            if (bmp == null || vsurf == null) return false;
            vbmp = bmp;
            Canvas cv;
            try {
                cv = vsurf.lockHardwareCanvas();
            } catch (Throwable t) {
                cv = vsurf.lockCanvas(null);
            }
            cv.drawBitmap(bmp, null, vrect, null);
            vsurf.unlockCanvasAndPost(cv);
            vdrain(false);
            return true;
        } catch (Throwable t) {
            return false;
        }
    }

    private void vdrain(boolean end) {
        int idleLoops = 0;
        while (true) {
            int idx = venc.dequeueOutputBuffer(vinfo, end ? 10000 : 0);
            if (idx == MediaCodec.INFO_TRY_AGAIN_LATER) {
                if (!end) return;
                if (++idleLoops > 300) return;
            } else if (idx == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                if (!vmuxStarted) {
                    vtrack = vmux.addTrack(venc.getOutputFormat());
                    vmux.start();
                    vmuxStarted = true;
                }
            } else if (idx >= 0) {
                ByteBuffer buf = venc.getOutputBuffer(idx);
                if ((vinfo.flags & MediaCodec.BUFFER_FLAG_CODEC_CONFIG) != 0) vinfo.size = 0;
                if (vinfo.size > 0 && vmuxStarted && buf != null) {
                    buf.position(vinfo.offset);
                    buf.limit(vinfo.offset + vinfo.size);
                    // frames arrive as fast as they are drawn, so the timeline is set here: one frame per 1/fps
                    vinfo.presentationTimeUs = (long) vout * 1000000L / vfps;
                    vout++;
                    vmux.writeSampleData(vtrack, buf, vinfo);
                }
                boolean eos = (vinfo.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0;
                venc.releaseOutputBuffer(idx, false);
                if (eos) return;
            }
        }
    }

    /** Keeps the screen on while a video is being made, so the phone does not sleep part way. */
    private void keepAwake(boolean on) {
        runOnUiThread(() -> {
            if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        });
    }

    private void vrelease() {
        keepAwake(false);
        vstopWorker(false);
        try { if (vbmp != null) vbmp.recycle(); } catch (Throwable t) { }
        vbmp = null;
        try { if (venc != null) { venc.stop(); } } catch (Throwable t) { }
        try { if (venc != null) { venc.release(); } } catch (Throwable t) { }
        try { if (vsurf != null) { vsurf.release(); } } catch (Throwable t) { }
        try { if (vmux != null && vmuxStarted) { vmux.stop(); } } catch (Throwable t) { }
        try { if (vmux != null) { vmux.release(); } } catch (Throwable t) { }
        venc = null; vmux = null; vsurf = null; vmuxStarted = false; vtrack = -1; vout = 0;
    }

    private File savedFile() {
        return new File(getFilesDir(), "activities.csv");
    }

    /** Writes through a temp file so a failed write never destroys the previous copy. */
    private void saveCopy(byte[] data) {
        try {
            File tmp = new File(getFilesDir(), "activities.csv.tmp");
            try (FileOutputStream os = new FileOutputStream(tmp)) {
                os.write(data);
                os.getFD().sync();
            }
            File dst = savedFile();
            if (dst.exists() && !dst.delete()) return;
            //noinspection ResultOfMethodCallIgnored
            tmp.renameTo(dst);
        } catch (Throwable ignored) { }
    }

    private File chalFile() {
        return new File(getFilesDir(), "challenges.csv");
    }

    /** The challenges file is optional. A new export without one clears the old copy. */
    private void saveChal(byte[] chal) {
        try {
            File dst = chalFile();
            if (chal == null || chal.length == 0) {
                if (dst.exists()) //noinspection ResultOfMethodCallIgnored
                    dst.delete();
                return;
            }
            File tmp = new File(getFilesDir(), "challenges.csv.tmp");
            try (FileOutputStream os = new FileOutputStream(tmp)) {
                os.write(chal);
                os.getFD().sync();
            }
            if (dst.exists() && !dst.delete()) return;
            //noinspection ResultOfMethodCallIgnored
            tmp.renameTo(dst);
        } catch (Throwable ignored) { }
    }

    private void sendVar(String var, byte[] data) {
        String b64 = data == null ? "" : Base64.encodeToString(data, Base64.NO_WRAP);
        js("window." + var + "='';");
        final int step = 300000;
        for (int i = 0; i < b64.length(); i += step) {
            js("window." + var + "+='" + b64.substring(i, Math.min(b64.length(), i + step)) + "';");
        }
    }

    private void sendToJs(String name, byte[] data, byte[] chal, boolean fromSaved) {
        sendVar("__nc", chal);
        sendVar("__nx", data);
        js("window.onNativeExport(" + JSONObject.quote(name) + "," + fromSaved + ");");
    }

    private void loadSavedCopy() {
        try (InputStream in = new FileInputStream(savedFile())) {
            byte[] data = readAll(in);
            if (data.length == 0) throw new Exception("empty");
            byte[] chal = null;
            try (InputStream cin = new FileInputStream(chalFile())) {
                chal = readAll(cin);
            } catch (Throwable ignored) { }
            sendToJs("activities.csv", data, chal, true);
        } catch (Throwable t) {
            js("window.onNativeError&&window.onNativeError('nosaved');");
        }
    }

    private class Bridge {
        @JavascriptInterface
        public boolean hasSaved() {
            File f = savedFile();
            return f.exists() && f.length() > 0;
        }

        @JavascriptInterface
        public void loadSaved() {
            new Thread(MainActivity.this::loadSavedCopy).start();
        }

        @JavascriptInterface
        public void clearSaved() {
            //noinspection ResultOfMethodCallIgnored
            savedFile().delete();
            //noinspection ResultOfMethodCallIgnored
            chalFile().delete();
        }

        @JavascriptInterface
        public void pickExport() {
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                startActivityForResult(i, PICK_EXPORT);
            });
        }


        @JavascriptInterface
        public boolean videoBegin(int w, int h, int fps, String name) {
            try {
                vrelease();
                vw = w; vh = h; vfps = fps; vname = name;
                vrect = new Rect(0, 0, w, h);
                vfile = new File(getCacheDir(), "story.mp4");
                if (vfile.exists()) vfile.delete();
                MediaFormat f = MediaFormat.createVideoFormat("video/avc", w, h);
                f.setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface);
                f.setInteger(MediaFormat.KEY_BIT_RATE, w >= 1000 ? 16000000 : 9000000);
                f.setInteger(MediaFormat.KEY_FRAME_RATE, fps);
                f.setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 1);
                venc = MediaCodec.createEncoderByType("video/avc");
                venc.configure(f, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE);
                vsurf = venc.createInputSurface();
                venc.start();
                vmux = new MediaMuxer(vfile.getAbsolutePath(), MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4);
                vstartWorker();
                keepAwake(true);
                return true;
            } catch (Throwable t) {
                vrelease();
                return false;
            }
        }

        /** One frame as base64 JPEG. It is queued for the worker thread; this blocks only while the queue is full. */
        @JavascriptInterface
        public boolean videoFrame(String base64Jpeg) {
            try {
                if (vfail || vq == null) return false;
                vq.put(base64Jpeg);
                return !vfail;
            } catch (Throwable t) {
                return false;
            }
        }

        @JavascriptInterface
        public void videoAbort() {
            vrelease();
        }

        /** mode "save" writes to Movies/SixMile. mode "share" saves and opens Instagram, or the share sheet. */
        @JavascriptInterface
        public boolean videoEnd(String mode) {
            try {
                vstopWorker(true);
                if (vfail) { vrelease(); return false; }
                venc.signalEndOfInputStream();
                vdrain(true);
                vrelease();
                if (vfile == null || !vfile.exists() || vfile.length() < 1000) return false;
                ContentValues v = new ContentValues();
                v.put(MediaStore.Video.Media.DISPLAY_NAME, vname);
                v.put(MediaStore.Video.Media.MIME_TYPE, "video/mp4");
                v.put(MediaStore.Video.Media.RELATIVE_PATH, Environment.DIRECTORY_MOVIES + "/SixMile");
                v.put(MediaStore.Video.Media.IS_PENDING, 1);
                final Uri uri = getContentResolver().insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, v);
                if (uri == null) return false;
                try (OutputStream os = getContentResolver().openOutputStream(uri);
                     FileInputStream in = new FileInputStream(vfile)) {
                    if (os == null) return false;
                    byte[] buf = new byte[65536];
                    int n;
                    while ((n = in.read(buf)) > 0) os.write(buf, 0, n);
                }
                ContentValues done = new ContentValues();
                done.put(MediaStore.Video.Media.IS_PENDING, 0);
                getContentResolver().update(uri, done, null, null);
                vfile.delete();
                if ("share".equals(mode)) {
                    runOnUiThread(() -> {
                        Intent send = new Intent(Intent.ACTION_SEND);
                        send.setType("video/mp4");
                        send.putExtra(Intent.EXTRA_STREAM, uri);
                        send.setClipData(ClipData.newRawUri("story", uri));
                        send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        send.setPackage("com.instagram.android");
                        try {
                            startActivity(send);
                        } catch (Exception e) {
                            send.setPackage(null);
                            startActivity(Intent.createChooser(send, "Share video"));
                        }
                    });
                }
                return true;
            } catch (Throwable t) {
                vrelease();
                return false;
            }
        }

        private final HashMap<String, Uri> saved = new HashMap<>();

        /** mode "save" writes to Pictures/SixMile. mode "share" saves (once) and opens Instagram, or the share sheet. */
        @JavascriptInterface
        public boolean saveImage(String base64, String name, String mode) {
            try {
                Uri uri = saved.get(name);
                if (uri == null) {
                    byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.Images.Media.DISPLAY_NAME, name);
                    v.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
                    v.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/SixMile");
                    v.put(MediaStore.Images.Media.IS_PENDING, 1);
                    uri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                    if (uri == null) return false;
                    try (OutputStream os = getContentResolver().openOutputStream(uri)) {
                        if (os == null) return false;
                        os.write(bytes);
                    }
                    ContentValues done = new ContentValues();
                    done.put(MediaStore.Images.Media.IS_PENDING, 0);
                    getContentResolver().update(uri, done, null, null);
                    saved.put(name, uri);
                }
                if ("share".equals(mode)) {
                    final Uri shareUri = uri;
                    runOnUiThread(() -> {
                        Intent send = new Intent(Intent.ACTION_SEND);
                        send.setType("image/png");
                        send.putExtra(Intent.EXTRA_STREAM, shareUri);
                        send.setClipData(ClipData.newRawUri("slide", shareUri));
                        send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        send.setPackage("com.instagram.android");
                        try {
                            startActivity(send);
                        } catch (Exception e) {
                            send.setPackage(null);
                            startActivity(Intent.createChooser(send, "Share slide"));
                        }
                    });
                }
                return true;
            } catch (Throwable t) {
                return false;
            }
        }
    }
}
