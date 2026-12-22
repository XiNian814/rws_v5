package com.rws.studio;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.net.Uri;
import android.util.Base64;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.view.KeyEvent;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.ByteArrayOutputStream;
import java.io.OutputStream;

public class MainActivity extends Activity {
    private WebView wv;
    private ValueCallback<Uri[]> fileCb;
    private static final int REQ_FILE = 4001;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        hookBackInvoked();
        applyFullscreen();
        wv = new WebView(this);
        wv.setBackgroundColor(Color.WHITE);
        WebSettings s = wv.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        /* F33: offline OCR reads wasm+onnx from file://, needs cross-file access */
        s.setAllowFileAccessFromFileURLs(true);
        s.setAllowUniversalAccessFromFileURLs(true);
        /* F33: offline OCR reads wasm+onnx from file://, needs cross-file access */
        s.setAllowFileAccessFromFileURLs(true);
        s.setAllowUniversalAccessFromFileURLs(true);
        /* F33: offline OCR reads wasm+onnx from file://, needs cross-file access */
        s.setAllowFileAccessFromFileURLs(true);
        s.setAllowUniversalAccessFromFileURLs(true);
        s.setAllowContentAccess(true);
        s.setUseWideViewPort(false);
        s.setLoadWithOverviewMode(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        /* F24：输入焦点跟随 —— WebView 自身持焦，点输入框即可弹键盘 */
        wv.setFocusable(true);
        wv.setFocusableInTouchMode(true);
        // 固定浅色渲染：避免系统深色模式把网页强制反色成灰蒙
        if (Build.VERSION.SDK_INT >= 29) {
            try { s.setForceDark(android.webkit.WebSettings.FORCE_DARK_OFF); } catch (Throwable ignored) { }
        }
        try {
            getWindow().getDecorView().setBackgroundColor(Color.WHITE);
        } catch (Throwable ignored) { }

        wv.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, String url) {
                if (url == null) return false;
                if (url.startsWith("file:") || url.startsWith("about:")) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception e) { }
                return true;
            }

            @Override
            public void onPageFinished(final WebView v, String url) {
                forcePushInsets();
                try {
                    final String js = getIntent() == null ? null : getIntent().getStringExtra("js");
                    if (js == null || js.length() == 0) return;
                    /* 调试脚本一次性执行：执行前先摘掉 extra，否则每次页面加载都会重跑，可能反复改写数据 */
                    try { getIntent().removeExtra("js"); } catch (Throwable ignored) { }
                    new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(new Runnable() {
                        public void run() {
                            try { v.evaluateJavascript(js, null); } catch (Throwable e) { }
                        }
                    }, 3000);
                } catch (Throwable e) { }
            }
        });

        wv.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(android.webkit.ConsoleMessage m) {
                try { android.util.Log.i("RWSJS", "JS: " + m.message()); } catch (Throwable e) { }
                return true;
            }

            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
                fileCb = cb;
                Intent i = null;
                try { i = params.createIntent(); } catch (Exception e) { i = null; }
                if (i == null) {
                    i = new Intent(Intent.ACTION_GET_CONTENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    i.setType("*/*");
                }
                try {
                    startActivityForResult(i, REQ_FILE);
                    return true;
                } catch (Exception e) {
                    fileCb = null;
                    return false;
                }
            }
        });

        wv.addJavascriptInterface(new Bridge(), "AndroidNative");
        wv.loadUrl("file:///android_asset/index.html" + hashFromIntent());
        setContentView(wv, new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        forcePushInsets();
        wv.postDelayed(new Runnable() {
            public void run() { forcePushInsets(); }
        }, 260);
    }

    /* ===== F69：照物料管理系统重做全面屏（隐藏系统栏，沉浸式） ===== */
    private void applyFullscreen() {
        try {
            android.view.Window win = getWindow();
            win.addFlags(android.view.WindowManager.LayoutParams.FLAG_FULLSCREEN
                    | android.view.WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS);
            win.setStatusBarColor(Color.TRANSPARENT);
            win.setNavigationBarColor(Color.TRANSPARENT);
            if (Build.VERSION.SDK_INT >= 30) {
                android.view.WindowInsetsController c = win.getInsetsController();
                if (c != null) {
                    c.hide(android.view.WindowInsets.Type.systemBars());
                    c.setSystemBarsBehavior(
                            android.view.WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                }
                win.setDecorFitsSystemWindows(false);
            }
            if (Build.VERSION.SDK_INT >= 28) {
                android.view.WindowManager.LayoutParams lp = win.getAttributes();
                if (lp.layoutInDisplayCutoutMode
                        != android.view.WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES) {
                    lp.layoutInDisplayCutoutMode =
                            android.view.WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
                    win.setAttributes(lp);
                }
            }
            win.getDecorView().setSystemUiVisibility(
                    android.view.View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | android.view.View.SYSTEM_UI_FLAG_FULLSCREEN
                            | android.view.View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | android.view.View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | android.view.View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | android.view.View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        } catch (Throwable ignored) { }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) applyFullscreen();
    }

    @Override
    public void onConfigurationChanged(android.content.res.Configuration cfg) {
        super.onConfigurationChanged(cfg);
        applyFullscreen();
        forcePushInsets();
    }

    /* ===== F67：全屏下的系统栏高度注入（隐藏后为 0，仅作保险） ===== */
    private int insetTop = 0, insetBot = 0, lastTop = -1, lastBot = -1;

    private void applyEdgeToEdge() {
        try {
            final android.view.Window win = getWindow();
            win.addFlags(android.view.WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
            win.setStatusBarColor(Color.TRANSPARENT);
            win.setNavigationBarColor(Color.TRANSPARENT);
            if (Build.VERSION.SDK_INT >= 28) {
                try {
                    android.view.WindowManager.LayoutParams lp = win.getAttributes();
                    lp.layoutInDisplayCutoutMode =
                            android.view.WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
                    win.setAttributes(lp);
                } catch (Throwable ignored) { }
            }
            if (Build.VERSION.SDK_INT >= 30) {
                win.setDecorFitsSystemWindows(false);
                try {
                    android.view.WindowInsetsController ic = win.getInsetsController();
                    if (ic != null) {
                        int mask = android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                                | android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                        ic.setSystemBarsAppearance(mask, mask);
                    }
                } catch (Throwable ignored) { }
            } else {
                int vis = android.view.View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | android.view.View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | android.view.View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;
                if (Build.VERSION.SDK_INT >= 23) vis |= android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                if (Build.VERSION.SDK_INT >= 26) vis |= android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                win.getDecorView().setSystemUiVisibility(vis);
            }
            /* F69：系统栏已隐藏，兜底置 0；真实 insets 到来（0 或变化）后自动同步 */
            insetTop = 0;
            insetBot = 0;
            win.getDecorView().setOnApplyWindowInsetsListener(new android.view.View.OnApplyWindowInsetsListener() {
                @Override
                public android.view.WindowInsets onApplyWindowInsets(android.view.View v, android.view.WindowInsets insets) {
                    int top = 0, bot = 0;
                    try {
                        if (Build.VERSION.SDK_INT >= 30) {
                            android.graphics.Insets in = insets.getInsets(
                                    android.view.WindowInsets.Type.systemBars()
                                            | android.view.WindowInsets.Type.displayCutout());
                            top = in.top;
                            bot = in.bottom;
                        } else {
                            top = insets.getSystemWindowInsetTop();
                            bot = insets.getSystemWindowInsetBottom();
                        }
                    } catch (Throwable ignored) { }
                    insetTop = top;
                    insetBot = bot;
                    pushInsets(top, bot);
                    return insets;
                }
            });
        } catch (Throwable ignored) { }
    }

    private int sysBarPx(String name) {
        try {
            int id = getResources().getIdentifier(name, "dimen", "android");
            if (id > 0) return getResources().getDimensionPixelSize(id);
        } catch (Throwable ignored) { }
        return 0;
    }

    /** 把系统栏高度（px）按 density 折算成 CSS px 注入网页变量 --sat / --sab */
    private void pushInsets(int topPx, int botPx) {
        if (topPx == lastTop && botPx == lastBot) return;
        lastTop = topPx;
        lastBot = botPx;
        float d = getResources().getDisplayMetrics().density;
        if (d <= 0f) d = 1f;
        final String js = "var r=document.documentElement;"
                + "r.style.setProperty('--sat','" + (topPx / d) + "px');"
                + "r.style.setProperty('--sab','" + (botPx / d) + "px');";
        final WebView w = wv;
        if (w == null) return;
        w.post(new Runnable() {
            public void run() {
                try { w.evaluateJavascript(js, null); } catch (Throwable ignored) { }
            }
        });
    }

    private void forcePushInsets() {
        lastTop = -1;
        lastBot = -1;
        pushInsets(insetTop, insetBot);
    }

    private String hashFromIntent() {
        try {
            Intent it = getIntent();
            String h = it == null ? null : it.getStringExtra("hash");
            if (h != null && h.startsWith("#")) return h;
        } catch (Exception e) { }
        return "#/";
    }

    @Override
    protected void onNewIntent(Intent it) {
        super.onNewIntent(it);
        setIntent(it);
        String h = hashFromIntent();
        if (h.length() > 0 && wv != null) {
            wv.evaluateJavascript("location.hash='" + h.substring(1) + "'", null);
        }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if (req == REQ_FILE) {
            Uri[] out = null;
            if (res == RESULT_OK && data != null && data.getData() != null) {
                out = new Uri[]{ data.getData() };
            }
            if (fileCb != null) fileCb.onReceiveValue(out);
            fileCb = null;
            return;
        }
        super.onActivityResult(req, res, data);
    }

    @Override
    protected void onResume() {
        super.onResume();
        applyFullscreen();
        if (wv != null) {
            wv.postDelayed(new Runnable() {
                public void run() {
                    wv.evaluateJavascript("window.__rwsPrintDone&&window.__rwsPrintDone()", null);
                }
            }, 300);
        }
    }

    /* F23（对齐物料管理系统）：返回键先问页面，页面不管就退到后台，不销毁界面 */
    @Override
    public boolean onKeyDown(int code, KeyEvent e) {
        if (code == KeyEvent.KEYCODE_BACK && wv != null) {
            android.util.Log.i("RWSBACK", "onKeyDown BACK");
            handleBack();
            return true;
        }
        return super.onKeyDown(code, e);
    }

    private void uiToast(final String msg) {
        runOnUiThread(new Runnable() {
            public void run() { Toast.makeText(MainActivity.this, msg, Toast.LENGTH_SHORT).show(); }
        });
    }

    private String mimeOf(String name) {
        if (name.endsWith(".csv")) return "text/csv";
        if (name.endsWith(".json")) return "application/json";
        if (name.endsWith(".png")) return "image/png";
        if (name.endsWith(".html")) return "text/html";
        return "application/octet-stream";
    }

    private String writeBytes(String name, byte[] data) {
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                v.put(MediaStore.MediaColumns.MIME_TYPE, mimeOf(name));
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/报表工坊");
                v.put(MediaStore.MediaColumns.IS_PENDING, 1);
                Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (uri == null) return "ERR:无法创建文件";
                OutputStream os = getContentResolver().openOutputStream(uri);
                os.write(data);
                os.flush();
                os.close();
                ContentValues v2 = new ContentValues();
                v2.put(MediaStore.MediaColumns.IS_PENDING, 0);
                getContentResolver().update(uri, v2, null, null);
                return "Download/报表工坊/" + name;
            } else {
                java.io.File dir = new java.io.File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "报表工坊");
                if (!dir.exists()) dir.mkdirs();
                java.io.File f = new java.io.File(dir, name);
                java.io.FileOutputStream fo = new java.io.FileOutputStream(f);
                fo.write(data);
                fo.flush();
                fo.close();
                return f.getAbsolutePath();
            }
        } catch (Exception e) {
            return "ERR:" + e;
        }
    }

    private class Bridge {
        @JavascriptInterface
        public String appVersion() { return "1.1.0"; }

        /* F68：同步返回状态栏/导航栏高度（CSS px），供 <head> 首帧脚本写 --sat / --sab */
        @JavascriptInterface
        public String insetsPx() {
            float d = getResources().getDisplayMetrics().density;
            if (d <= 0f) d = 1f;
            return (insetTop / d) + "," + (insetBot / d);
        }

        /* F67：网页切深浅主题时同步系统栏图标明暗；dark=true 用浅色图标 */
        @JavascriptInterface
        public void setBarIcons(final boolean dark) {
            runOnUiThread(new Runnable() {
                public void run() {
                    try {
                        if (Build.VERSION.SDK_INT >= 30) {
                            android.view.WindowInsetsController ic = getWindow().getInsetsController();
                            if (ic != null) {
                                int mask = android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                                        | android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                                ic.setSystemBarsAppearance(dark ? 0 : mask, mask);
                            }
                        } else {
                            int vis = getWindow().getDecorView().getSystemUiVisibility();
                            if (Build.VERSION.SDK_INT >= 23) {
                                if (dark) vis &= ~android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                                else vis |= android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                            }
                            if (Build.VERSION.SDK_INT >= 26) {
                                if (dark) vis &= ~android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                                else vis |= android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                            }
                            getWindow().getDecorView().setSystemUiVisibility(vis);
                        }
                    } catch (Throwable ignored) { }
                }
            });
        }

        @JavascriptInterface
        public String captureImage(final String name, final float x, final float y, final float w, final float h,
                                    final int outW, final int outH) {
            if (w < 8f || h < 8f) return "ERR:导出区域无效";
            wv.postDelayed(new Runnable() {
                public void run() {
                    try {
                        float d = getResources().getDisplayMetrics().density;
                        int vw = wv.getWidth(), vh = wv.getHeight();
                        if (vw < 1 || vh < 1) { uiToast("页面未就绪"); return; }
                        Bitmap full = Bitmap.createBitmap(vw, vh, Bitmap.Config.ARGB_8888);
                        Canvas c = new Canvas(full);
                        c.drawColor(Color.WHITE);
                        wv.draw(c);   // 1:1 绘制，不依赖 canvas 矩阵
                        int cx = Math.max(0, Math.round(x * d));
                        int cy = Math.max(0, Math.round(y * d));
                        int cw = Math.min(Math.round(w * d), vw - cx);
                        int ch = Math.min(Math.round(h * d), vh - cy);
                        if (cw < 8 || ch < 8) { full.recycle(); uiToast("导出区域超出屏幕"); return; }
                        Bitmap crop = Bitmap.createBitmap(full, cx, cy, cw, ch);
                        full.recycle();
                        int tw = outW > 0 ? outW : cw;
                        int th = outH > 0 ? outH : ch;
                        Bitmap out;
                        if (tw == cw && th == ch) {
                            out = crop;
                        } else {
                            out = Bitmap.createBitmap(tw, th, Bitmap.Config.ARGB_8888);
                            Canvas oc = new Canvas(out);
                            oc.drawColor(Color.WHITE);
                            float sc = Math.min((float) tw / cw, (float) th / ch);
                            int dw = Math.max(1, Math.round(cw * sc));
                            int dh = Math.max(1, Math.round(ch * sc));
                            float left = (tw - dw) / 2f, top = (th - dh) / 2f;
                            android.graphics.Paint pt = new android.graphics.Paint(
                                    android.graphics.Paint.FILTER_BITMAP_FLAG | android.graphics.Paint.ANTI_ALIAS_FLAG);
                            oc.drawBitmap(crop, new android.graphics.Rect(0, 0, cw, ch),
                                    new android.graphics.RectF(left, top, left + dw, top + dh), pt);
                        }
                        ByteArrayOutputStream bo = new ByteArrayOutputStream();
                        out.compress(Bitmap.CompressFormat.PNG, 100, bo);
                        if (out != crop) out.recycle();
                        crop.recycle();
                        String r = writeBytes((name == null || name.length() == 0) ? "report.png" : name, bo.toByteArray());
                        uiToast(r.startsWith("ERR:") ? ("导出图片失败：" + r)
                                : ("已保存：" + r + "（" + tw + "×" + th + "）"));
                    } catch (Throwable t) {
                        uiToast("导出图片失败：" + t);
                    }
                }
            }, 380);
            return "OK";
        }

        @JavascriptInterface
        public String saveAppFile(String name, String content) {
            try {
                if (name == null || name.length() == 0) name = "appfile.txt";
                java.io.File dir = new java.io.File(getFilesDir(), "logos");
                if (!dir.exists()) dir.mkdirs();
                java.io.File f = new java.io.File(dir, name);
                java.io.FileOutputStream fo = new java.io.FileOutputStream(f);
                fo.write(content == null ? new byte[0] : content.getBytes("UTF-8"));
                fo.flush();
                fo.close();
                return f.getAbsolutePath();
            } catch (Exception e) {
                return "ERR:" + e;
            }
        }

        @JavascriptInterface
        public void toast(String msg) { uiToast(msg); }

        @JavascriptInterface
        public String saveFile(String name, String content) {
            if (name == null || name.length() == 0) name = "export.txt";
            try {
                byte[] data = content == null ? new byte[0] : content.getBytes("UTF-8");
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                    v.put(MediaStore.MediaColumns.MIME_TYPE, mimeOf(name));
                    v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/\u62a5\u8868\u5de5\u574a");
                    v.put(MediaStore.MediaColumns.IS_PENDING, 1);
                    Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                    if (uri == null) return "ERR:\u65e0\u6cd5\u521b\u5efa\u6587\u4ef6";
                    OutputStream os = getContentResolver().openOutputStream(uri);
                    os.write(data);
                    os.flush();
                    os.close();
                    ContentValues v2 = new ContentValues();
                    v2.put(MediaStore.MediaColumns.IS_PENDING, 0);
                    getContentResolver().update(uri, v2, null, null);
                    return "Download/\u62a5\u8868\u5de5\u574a/" + name;
                } else {
                    java.io.File dir = new java.io.File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "\u62a5\u8868\u5de5\u574a");
                    if (!dir.exists()) dir.mkdirs();
                    java.io.File f = new java.io.File(dir, name);
                    java.io.FileOutputStream fo = new java.io.FileOutputStream(f);
                    fo.write(data);
                    fo.flush();
                    fo.close();
                    return f.getAbsolutePath();
                }
            } catch (Exception e) {
                return "ERR:" + e;
            }
        }

        @JavascriptInterface
        public String saveImage(String name, String dataUrl) {
            if (name == null || name.length() == 0) name = "export.png";
            try {
                String b64 = dataUrl == null ? "" : dataUrl;
                int k = b64.indexOf(",");
                if (k > 0) b64 = b64.substring(k + 1);
                byte[] data = Base64.decode(b64, Base64.DEFAULT);
                String rel = Environment.DIRECTORY_PICTURES + "/\u62a5\u8868\u5de5\u574a/";
                if (Build.VERSION.SDK_INT >= 29) {
                    Uri col = MediaStore.Images.Media.EXTERNAL_CONTENT_URI;
                    long hitId = -1L;
                    java.util.ArrayList<Long> stale = new java.util.ArrayList<Long>();
                    String base = name, ext = "";
                    int dot = name.lastIndexOf('.');
                    if (dot > 0) { base = name.substring(0, dot); ext = name.substring(dot); }
                    try {
                        android.database.Cursor cu = getContentResolver().query(col,
                                new String[]{MediaStore.MediaColumns._ID, MediaStore.MediaColumns.DISPLAY_NAME},
                                MediaStore.MediaColumns.RELATIVE_PATH + "=?", new String[]{rel}, null);
                        while (cu != null && cu.moveToNext()) {
                            long rid = cu.getLong(0);
                            String dn = cu.getString(1);
                            if (dn == null) continue;
                            if (dn.equals(name)) hitId = rid;
                            else if (dn.startsWith(base + " (") && dn.endsWith(")" + ext)) stale.add(rid);
                        }
                        if (cu != null) cu.close();
                    } catch (Exception eq) {
                        android.util.Log.w("RWS", "q " + eq);
                    }
                    if (hitId > 0) {
                        Uri target = android.content.ContentUris.withAppendedId(col, hitId);
                        try {
                            OutputStream os;
                            try {
                                os = getContentResolver().openOutputStream(target, "rwt");
                            } catch (Exception e1) {
                                os = getContentResolver().openOutputStream(target, "w");
                            }
                            os.write(data);
                            os.flush();
                            os.close();
                            try {
                                ContentValues vd = new ContentValues();
                                vd.put(MediaStore.MediaColumns.DATE_MODIFIED, System.currentTimeMillis() / 1000);
                                getContentResolver().update(target, vd, null, null);
                            } catch (Exception e4) { }
                            for (Long sid : stale) {
                                try {
                                    getContentResolver().delete(
                                            android.content.ContentUris.withAppendedId(col, sid), null, null);
                                } catch (Exception e3) { }
                            }
                            android.util.Log.i("RWS", "overwrite " + name + " id=" + hitId + " stale=" + stale.size());
                            return "Pictures/\u62a5\u8868\u5de5\u574a/" + name;
                        } catch (Exception e2) {
                            android.util.Log.w("RWS", "overwrite-fail " + e2);
                        }
                    }
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                    v.put(MediaStore.MediaColumns.MIME_TYPE, "image/png");
                    v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/\u62a5\u8868\u5de5\u574a");
                    v.put(MediaStore.MediaColumns.IS_PENDING, 1);
                    Uri uri = getContentResolver().insert(col, v);
                    if (uri == null) return "ERR:\u65e0\u6cd5\u521b\u5efa\u6587\u4ef6";
                    OutputStream os = getContentResolver().openOutputStream(uri);
                    os.write(data);
                    os.flush();
                    os.close();
                    ContentValues v2 = new ContentValues();
                    v2.put(MediaStore.MediaColumns.IS_PENDING, 0);
                    getContentResolver().update(uri, v2, null, null);
                    return "Pictures/\u62a5\u8868\u5de5\u574a/" + name;
                } else {
                    java.io.File dir = new java.io.File(
                            Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES),
                            "\u62a5\u8868\u5de5\u574a");
                    if (!dir.exists()) dir.mkdirs();
                    java.io.File f = new java.io.File(dir, name);
                    java.io.FileOutputStream fo = new java.io.FileOutputStream(f);
                    fo.write(data);
                    fo.flush();
                    fo.close();
                    return f.getAbsolutePath();
                }
            } catch (Exception e) {
                return "ERR:" + e;
            }
        }

        private String savePngBytes(byte[] data, String name) {
            try {
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                    v.put(MediaStore.MediaColumns.MIME_TYPE, "image/png");
                    v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/\u62a5\u8868\u5de5\u574a");
                    v.put(MediaStore.MediaColumns.IS_PENDING, 1);
                    /* 同名覆盖：删掉 Pictures/报表工坊 下同名旧图，避免出现 (1)(2) 副本 */
                    try {
                        getContentResolver().delete(
                                MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
                                MediaStore.MediaColumns.DISPLAY_NAME + "=? AND "
                                        + MediaStore.MediaColumns.RELATIVE_PATH + " LIKE ?",
                                new String[]{name,
                                        Environment.DIRECTORY_PICTURES + "/报表工坊/%"});
                    } catch (Exception eDel) {
                        android.util.Log.w("RWS", "overwrite-skip " + eDel);
                    }
                    Uri uri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                    if (uri == null) return "ERR:\u65e0\u6cd5\u521b\u5efa\u6587\u4ef6";
                    OutputStream os = getContentResolver().openOutputStream(uri);
                    os.write(data);
                    os.flush();
                    os.close();
                    ContentValues v2 = new ContentValues();
                    v2.put(MediaStore.MediaColumns.IS_PENDING, 0);
                    getContentResolver().update(uri, v2, null, null);
                    return "Pictures/\u62a5\u8868\u5de5\u574a/" + name;
                } else {
                    java.io.File dir = new java.io.File(
                            Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES),
                            "\u62a5\u8868\u5de5\u574a");
                    if (!dir.exists()) dir.mkdirs();
                    java.io.File f = new java.io.File(dir, name);
                    java.io.FileOutputStream fo = new java.io.FileOutputStream(f);
                    fo.write(data);
                    fo.flush();
                    fo.close();
                    return f.getAbsolutePath();
                }
            } catch (Exception e) {
                return "ERR:" + e;
            }
        }

        @JavascriptInterface
        public String renderPng(final String name, final String htmlB64, final int outW, final int outH) {
            if (outW < 16 || outH < 16) return "ERR:\u5c3a\u5bf8\u65e0\u6548";
            try {
                final String html0 = new String(Base64.decode(htmlB64, Base64.DEFAULT), "UTF-8");
                logExport("req " + name + " " + outW + "x" + outH + " html=" + html0.length());
                runOnUiThread(new Runnable() {
                    public void run() {
                        renderShot(name, html0, outW, outH, 0, 1.0);
                    }
                });
                return "OK";
            } catch (Exception e) {
                logExport("decode: " + e);
                return "ERR:" + e;
            }
        }

        private void showExport(final String msg) {
            logExport("RESULT " + msg);
            try {
                runOnUiThread(new Runnable() {
                    public void run() {
                        try {
                            new android.app.AlertDialog.Builder(MainActivity.this)
                                    .setTitle("图片导出")
                                    .setMessage(msg)
                                    .setPositiveButton("好", null)
                                    .show();
                        } catch (Exception e) { uiToast(msg); }
                    }
                });
            } catch (Exception e) {
                uiToast(msg);
            }
        }

        private void logExport(String msg) {
            try { android.util.Log.e("RWS", String.valueOf(msg)); } catch (Exception e0) { }
            try {
                java.io.File dirp = getExternalFilesDir(null);
                if (dirp != null && !dirp.exists()) dirp.mkdirs();
                java.io.File f = new java.io.File(dirp, "export_log.txt");
                java.io.FileWriter fw = new java.io.FileWriter(f, true);
                fw.write(new java.text.SimpleDateFormat("MM-dd HH:mm:ss")
                        .format(new java.util.Date()) + " " + msg + "\n");
                fw.close();
            } catch (Exception e1) { }
        }

        /** body{zoom:X} 里的 X 是 CSS 像素比；物理像素 = CSS px * density，
         *  所以要让内容铺满 outW，必须除以 density。*/
        private String fixZoom(String html, double mul) {
            try {
                double dens = getResources().getDisplayMetrics().density;
                java.util.regex.Matcher m = java.util.regex.Pattern
                        .compile("body\\{zoom:([0-9.eE+-]+);\\}").matcher(html);
                if (m.find()) {
                    double z = Double.parseDouble(m.group(1)) / dens * mul;
                    String rep = String.format(java.util.Locale.US, "body{zoom:%.5f;}", z);
                    logExport("zoom " + m.group(1) + " / density " + dens + " * mul " + mul + " => " + z);
                    return m.replaceFirst(rep);
                }
            } catch (Throwable e) {
                logExport("fixZoom fail " + e);
            }
            return html;
        }

        /** 非白内容包围盒：返回 {minX, maxX, minY, maxY}，无内容时 minX=W, maxX=-1 */
        private int[] bbox(Bitmap bmp, int W, int H) {
            int minx = W, maxx = -1, miny = H, maxy = -1;
            int[] row = new int[W];
            for (int y = 0; y < H; y += 2) {
                try { bmp.getPixels(row, 0, W, 0, y, W, 1); } catch (Throwable e) { break; }
                for (int x = 0; x < W; x += 2) {
                    if ((row[x] & 0xFFFFFF) != 0xFFFFFF) {
                        if (x < minx) minx = x;
                        if (x > maxx) maxx = x;
                        if (y < miny) miny = y;
                        if (y > maxy) maxy = y;
                    }
                }
            }
            return new int[]{minx, maxx, miny, maxy};
        }

        private boolean saveBitmap(Bitmap bmp, String name, int W, int H, String src) {
            try {
                ByteArrayOutputStream bo = new ByteArrayOutputStream();
                bmp.compress(Bitmap.CompressFormat.PNG, 100, bo);
                bmp.recycle();
                logExport(src + " png bytes " + bo.size());
                String rs = savePngBytes(bo.toByteArray(), name);
                logExport(src + " saved " + W + "x" + H + " -> " + rs);
                showExport(rs.indexOf("ERR:") == 0
                        ? ("导出失败：" + rs)
                        : ("已导出：" + rs + "（" + W + "x" + H + "）"));
                return rs.indexOf("ERR:") != 0;
            } catch (Throwable e) {
                logExport(src + " save error " + e);
                showExport("保存失败：" + e);
                return false;
            }
        }

        private void renderShot(final String name, final String html, final int outW, final int outH, final int attempt, final double mul) {
            final WebView off = new WebView(MainActivity.this);
            try {
                WebSettings st = off.getSettings();
                st.setJavaScriptEnabled(false);
                st.setUseWideViewPort(false);
                st.setLoadWithOverviewMode(false);
                st.setSupportZoom(false);
                st.setBuiltInZoomControls(false);
                off.setBackgroundColor(Color.WHITE);
                off.setLayerType(android.view.View.LAYER_TYPE_SOFTWARE, null);
                if (attempt > 0) {
                    try {
                        ViewGroup dec = (ViewGroup) getWindow().getDecorView();
                        dec.addView(off, new ViewGroup.LayoutParams(outW, outH));
                        off.setTranslationX(-outW - 100);
                        logExport("attached to decor for attempt" + attempt);
                    } catch (Exception e) { logExport("attach fail: " + e); }
                }
                final int W = outW, H = outH;
                off.setWebViewClient(new WebViewClient() {
                    @Override
                    public void onPageFinished(WebView v, String url) {
                        logExport("pageFinished attempt" + attempt);
                        new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(new Runnable() {
                            public void run() {
                                boolean ok = false;
                                try {
                                    off.measure(
                                            android.view.View.MeasureSpec.makeMeasureSpec(W, android.view.View.MeasureSpec.EXACTLY),
                                            android.view.View.MeasureSpec.makeMeasureSpec(H, android.view.View.MeasureSpec.EXACTLY));
                                    off.layout(0, 0, W, H);
                                    logExport("layout done attempt" + attempt + " " + off.getWidth() + "x" + off.getHeight());
                                    Bitmap bmp = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888);
                                    Canvas c = new Canvas(bmp);
                                    c.drawColor(Color.WHITE);
                                    off.draw(c);
                                    int nonwhite = 0;
                                    for (int y = H / 10; y < H; y += Math.max(1, H / 30)) {
                                        for (int x = W / 10; x < W; x += Math.max(1, W / 30)) {
                                            if ((bmp.getPixel(x, y) & 0xFFFFFF) != 0xFFFFFF) nonwhite++;
                                        }
                                    }
                                    logExport("draw attempt" + attempt + " nonwhite=" + nonwhite);
                                    if (nonwhite < 5) {
                                        bmp.recycle();
                                    } else {
                                        int[] bb = bbox(bmp, W, H);
                                        int gotW = bb[1] - bb[0] + 1;
                                        logExport("bbox x" + bb[0] + ".." + bb[1] + " w=" + gotW
                                                + " y" + bb[2] + ".." + bb[3] + " targetW=" + W);
                                        double ratio = gotW > 0 ? (double) W / gotW : 1.0;
                                        if (gotW > 0 && Math.abs(ratio - 1.0) > 0.02 && attempt < 2) {
                                            int newH = (int) Math.round(outH * ratio * 1.15);
                                            if ((long) W * newH > 100000000L) {
                                                logExport("calib 目标过大，按当前输出 " + W + "x" + newH);
                                            } else {
                                                logExport("calib attempt" + attempt + " ratio=" + ratio
                                                        + " zoomMul=" + (mul * ratio) + " -> " + W + "x" + newH);
                                                ok = true;
                                                renderShot(name, html, W, newH, attempt + 1, mul * ratio);
                                            }
                                        }
                                        if (!ok) {
                                            if (gotW > 0 && gotW < W - 2) {
                                                Bitmap cut = Bitmap.createBitmap(bmp, bb[0], bb[2],
                                                        gotW, bb[3] - bb[2] + 1);
                                                bmp.recycle();
                                                bmp = cut;
                                                logExport("cropped to " + gotW + "x" + (bb[3] - bb[2] + 1));
                                                ok = saveBitmap(bmp, name, gotW, bb[3] - bb[2] + 1, "draw");
                                            } else {
                                                ok = saveBitmap(bmp, name, W, H, "draw");
                                            }
                                        }
                                    }
                                } catch (Throwable e) {
                                    logExport("draw attempt" + attempt + " error " + e);
                                } finally {
                                    try {
                                        ViewGroup parent = (ViewGroup) getWindow().getDecorView();
                                        parent.removeView(off);
                                    } catch (Exception e5) { }
                                    try { off.destroy(); } catch (Exception e6) { }
                                    if (!ok) {
                                        if (attempt == 0) renderShot(name, html, outW, outH, 1, mul);
                                        else showExport("导出失败：渲染为空（见 export_log.txt）");
                                    }
                                }
                            }
                        }, 1200);
                    }
                });
                off.loadDataWithBaseURL(null, fixZoom(html, mul), "text/html", "utf-8", null);
            } catch (Exception e) {
                logExport("draw setup: " + e);
                try { off.destroy(); } catch (Exception e2) { }
                showExport("导出失败：" + e);
            }
        }

        public void printPage(final String orientation) {
            runOnUiThread(new Runnable() {
                public void run() {
                    try {
                        PrintManager pm = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                        PrintAttributes attrs = new PrintAttributes.Builder()
                                .setMediaSize("landscape".equals(orientation)
                                        ? PrintAttributes.MediaSize.ISO_A4.asLandscape()
                                        : PrintAttributes.MediaSize.ISO_A4)
                                .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                                .build();
                        PrintDocumentAdapter ad = wv.createPrintDocumentAdapter("\u62a5\u8868");
                        pm.print("\u62a5\u8868\u5de5\u574a\u62a5\u8868", ad, attrs);
                    } catch (Exception e) {
                        uiToast("\u6253\u5370\u5931\u8d25\uff1a" + e.getMessage());
                    }
                }
            });
        }
    }

    /* F22：Android13+ 返回由 OnBackInvokedDispatcher 分发，反射注册（编译期用 android-28 jar） */
    private void hookBackInvoked() {
        if (Build.VERSION.SDK_INT < 33) return;
        try {
            Object dispatcher = getClass().getMethod("getOnBackInvokedDispatcher").invoke(this);
            if (dispatcher == null) return;
            final Class<?> cbCls = Class.forName("android.window.OnBackInvokedCallback");
            Object cb = java.lang.reflect.Proxy.newProxyInstance(
                cbCls.getClassLoader(), new Class<?>[]{cbCls},
                new java.lang.reflect.InvocationHandler() {
                    @Override
                    public Object invoke(Object proxy, java.lang.reflect.Method mth, Object[] args) {
                        if ("onBackInvoked".equals(mth.getName())) {
                            android.util.Log.i("RWSBACK", "onBackInvoked callback");
                            runOnUiThread(new Runnable() {
                                @Override public void run() { handleBack(); }
                            });
                        }
                        return null;
                    }
                });
            java.lang.reflect.Method reg = dispatcher.getClass()
                .getMethod("registerOnBackInvokedCallback", int.class, cbCls);
            reg.invoke(dispatcher, Integer.valueOf(0), cb);   /* 0 = PRIORITY_DEFAULT */
            android.util.Log.i("RWSBACK", "back callback registered");
        } catch (Throwable t) {
            android.util.Log.i("RWSBACK", "back hook failed: " + t);
        }
    }

    /* F23（对齐物料管理系统）：页面自己逐级返回；回到根页面则退到后台，数据不丢 */
    private void handleBack() {
        if (wv == null) { moveTaskToBack(true); return; }
        try {
            wv.evaluateJavascript(
                "(window.__handleBack && window.__handleBack()) ? '1' : '0'",
                new ValueCallback<String>() {
                    @Override
                    public void onReceiveValue(final String v) {
                        if (v == null || !v.contains("1")) {
                            android.util.Log.i("RWSBACK", "back -> moveTaskToBack");
                            runOnUiThread(new Runnable() {
                                @Override public void run() { moveTaskToBack(true); }
                            });
                        }
                    }
                });
        } catch (Throwable t) {
            moveTaskToBack(true);
        }
    }

    @Override
    public void onBackPressed() {
        android.util.Log.i("RWSBACK", "legacy onBackPressed");
        handleBack();
    }
}
