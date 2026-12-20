package app.sixmile;

import android.app.Activity;
import android.content.ContentValues;
import android.content.ClipData;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.util.Base64;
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
import java.util.HashMap;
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
    public void onBackPressed() {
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
            byte[] data = null;
            try (InputStream raw = getContentResolver().openInputStream(uri)) {
                if (raw == null) throw new Exception("read");
                BufferedInputStream in = new BufferedInputStream(raw);
                if (name.toLowerCase(Locale.ROOT).endsWith(".zip")) {
                    ZipInputStream zis = new ZipInputStream(in);
                    ZipEntry e;
                    while ((e = zis.getNextEntry()) != null) {
                        String n = e.getName().toLowerCase(Locale.ROOT);
                        if (!e.isDirectory() && (n.equals("activities.csv") || n.endsWith("/activities.csv"))) {
                            data = readAll(zis);
                            break;
                        }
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
            sendToJs(name, data, false);
        } catch (Throwable t) {
            js("window.onNativeError&&window.onNativeError('read');");
        }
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

    private void sendToJs(String name, byte[] data, boolean fromSaved) {
        String b64 = Base64.encodeToString(data, Base64.NO_WRAP);
        js("window.__nx='';");
        final int step = 300000;
        for (int i = 0; i < b64.length(); i += step) {
            js("window.__nx+='" + b64.substring(i, Math.min(b64.length(), i + step)) + "';");
        }
        js("window.onNativeExport(" + JSONObject.quote(name) + "," + fromSaved + ");");
    }

    private void loadSavedCopy() {
        try (InputStream in = new FileInputStream(savedFile())) {
            byte[] data = readAll(in);
            if (data.length == 0) throw new Exception("empty");
            sendToJs("activities.csv", data, true);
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
