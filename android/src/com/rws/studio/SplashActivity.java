package com.rws.studio;

import android.animation.ValueAnimator;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.graphics.drawable.ColorDrawable;
import android.os.Build;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.View;
import android.view.animation.DecelerateInterpolator;

/**
 * 启动动画。时间轴（总 1080ms）：
 * 0.00-0.26 图标 0.88→1.0 放大 + 淡入
 * 0.10-0.42 名称上移 14dp + 淡入
 * 0.34-0.86 底部进度线青色走满
 * 0.92-1.00 整体淡出，跳 MainActivity
 * 配色与图标 C（浅底墨蓝 + 青色高亮）一致。
 */
public class SplashActivity extends Activity {

    private SplashView sv;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().setBackgroundDrawable(new ColorDrawable(0xFFF6F8FB));
        applyFullscreen();
        sv = new SplashView();
        setContentView(sv);
        sv.start();
    }

    /* F69：启动页同样全屏（隐藏系统栏），与主界面一致 */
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
    protected void onResume() {
        super.onResume();
        applyFullscreen();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) applyFullscreen();
    }

    private void goMain() {
        if (isFinishing()) return;
        startActivity(new Intent(this, MainActivity.class));
        overridePendingTransition(android.R.anim.fade_in, android.R.anim.fade_out);
        finish();
    }

    private class SplashView extends View {
        private final float d = getResources().getDisplayMetrics().density;
        private Bitmap icon;
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint txt = new Paint(Paint.ANTI_ALIAS_FLAG);
        private float t = 0f;
        private final float ICON_DP = 96f;

        SplashView() {
            super(SplashActivity.this);
            icon = BitmapFactory.decodeResource(getResources(), R.mipmap.ic_launcher);
            txt.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
            txt.setTextSize(21f * d);
            txt.setColor(0xFF16324F);
            txt.setTextAlign(Paint.Align.CENTER);
            txt.setLetterSpacing(0.08f);
        }

        void start() {
            ValueAnimator a = ValueAnimator.ofFloat(0f, 1f);
            a.setDuration(1080);
            a.addUpdateListener(new ValueAnimator.AnimatorUpdateListener() {
                @Override public void onAnimationUpdate(ValueAnimator an) {
                    t = (float) an.getAnimatedValue();
                    invalidate();
                }
            });
            a.addListener(new android.animation.AnimatorListenerAdapter() {
                @Override public void onAnimationEnd(android.animation.Animator an) {
                    goMain();
                }
            });
            a.start();
        }

        private float seg(float from, float to) {
            if (t <= from) return 0f;
            if (t >= to) return 1f;
            return (t - from) / (to - from);
        }

        @Override
        protected void onDraw(Canvas c) {
            int w = getWidth(), h = getHeight();
            float cx = w / 2f;
            float cy = h * 0.43f;

            float overall = 1f - seg(0.92f, 1f);
            int alphaAll = (int) (255 * overall);

            /* 图标：缩放 + 淡入 */
            float g = seg(0f, 0.26f);
            float ease = (float) new DecelerateInterpolator().getInterpolation(g);
            float scale = 0.88f + 0.12f * ease;
            int icA = (int) (255 * ease * overall);
            if (icon != null && icA > 0) {
                float size = ICON_DP * d * scale;
                RectF dst = new RectF(cx - size / 2, cy - size / 2, cx + size / 2, cy + size / 2);
                p.setAlpha(icA);
                c.drawBitmap(icon, null, dst, p);
            }

            /* 名称：上移 + 淡入 */
            float g2 = seg(0.10f, 0.42f);
            float e2 = (float) new DecelerateInterpolator().getInterpolation(g2);
            txt.setAlpha((int) (255 * e2 * overall));
            float ty = cy + ICON_DP * d * 0.5f + 40f * d + (1 - e2) * 14f * d;
            c.drawText("报表匠", cx, ty, txt);

            /* 进度线 */
            float pw = 140f * d, ph = 3f * d;
            float px0 = cx - pw / 2, py0 = ty + 34f * d;
            p.setAlpha(alphaAll);
            p.setColor(0xFFE3E8EE);
            c.drawRoundRect(new RectF(px0, py0, px0 + pw, py0 + ph), ph / 2, ph / 2, p);
            float g3 = seg(0.34f, 0.86f);
            if (g3 > 0) {
                p.setColor(0xFF0FA3A3);
                c.drawRoundRect(new RectF(px0, py0, px0 + pw * g3, py0 + ph), ph / 2, ph / 2, p);
            }
        }
    }
}