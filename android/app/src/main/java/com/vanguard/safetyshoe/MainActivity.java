package com.vanguard.safetyshoe;

import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.widget.FrameLayout;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(NativePdfPlugin.class);
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        WindowCompat.setDecorFitsSystemWindows(window, false);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams layoutParams = window.getAttributes();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                layoutParams.layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
            } else {
                layoutParams.layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            }
            window.setAttributes(layoutParams);
        }

        applySystemBarAppearance();

        final ViewGroup contentView = findViewById(android.R.id.content);
        if (contentView == null) {
            return;
        }

        contentView.setBackgroundColor(Color.parseColor("#142544"));
        final View webContainer = contentView.getChildCount() > 0 ? contentView.getChildAt(0) : null;

        final View bottomBarBackdrop = new View(this);
        bottomBarBackdrop.setBackgroundColor(Color.WHITE);
        FrameLayout.LayoutParams bottomLp = new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            0,
            Gravity.BOTTOM
        );
        contentView.addView(bottomBarBackdrop, bottomLp);

        ViewCompat.setOnApplyWindowInsetsListener(contentView, (v, windowInsets) -> {
            Insets sysBars = windowInsets.getInsets(
                WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
            );
            Insets ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime());

            if (webContainer != null && webContainer.getLayoutParams() instanceof ViewGroup.MarginLayoutParams) {
                ViewGroup.MarginLayoutParams lp =
                    (ViewGroup.MarginLayoutParams) webContainer.getLayoutParams();
                int bottomInset = Math.max(sysBars.bottom, ime.bottom);
                if (
                    lp.leftMargin != sysBars.left ||
                    lp.topMargin != sysBars.top ||
                    lp.rightMargin != sysBars.right ||
                    lp.bottomMargin != bottomInset
                ) {
                    lp.setMargins(sysBars.left, sysBars.top, sysBars.right, bottomInset);
                    webContainer.setLayoutParams(lp);
                }
            }

            ViewGroup.LayoutParams bLp = bottomBarBackdrop.getLayoutParams();
            int backdropHeight = ime.bottom > 0 ? 0 : sysBars.bottom;
            if (bLp.height != backdropHeight) {
                bLp.height = backdropHeight;
                bottomBarBackdrop.setLayoutParams(bLp);
            }

            return WindowInsetsCompat.CONSUMED;
        });

        ViewCompat.requestApplyInsets(contentView);
    }

    @Override
    public void onResume() {
        super.onResume();
        applySystemBarAppearance();
    }

    private void applySystemBarAppearance() {
        Window window = getWindow();
        if (window == null) {
            return;
        }
        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(window, window.getDecorView());
        if (controller != null) {
            // Crisp white clock/battery/signal icons over #142544 Vanguard Navy top bar
            controller.setAppearanceLightStatusBars(false);
            // Dark gesture bar pill over white bottom navigation bar
            controller.setAppearanceLightNavigationBars(true);
        }
    }
}
