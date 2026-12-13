package com.lotuscloud.app;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(Bundle saved) {
        registerPlugin(LotusAudio.class);
        super.onCreate(saved);
        bridge.getWebView().setVerticalScrollBarEnabled(false);
        bridge.getWebView().setHorizontalScrollBarEnabled(false);
        bridge.getWebView().setOverScrollMode(android.view.View.OVER_SCROLL_NEVER);
        androidx.core.view.WindowCompat.setDecorFitsSystemWindows(getWindow(),false);
        fullscreen();
    }

    private void fullscreen(){
        androidx.core.view.WindowInsetsControllerCompat bars =
            androidx.core.view.WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        bars.setSystemBarsBehavior(androidx.core.view.WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        bars.hide(androidx.core.view.WindowInsetsCompat.Type.systemBars());
    }

    @Override public void onWindowFocusChanged(boolean focused){
        super.onWindowFocusChanged(focused);
        if(focused) fullscreen();
    }
}