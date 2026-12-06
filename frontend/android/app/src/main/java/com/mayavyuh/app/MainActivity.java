package com.mayavyuh.app;

import android.graphics.Color;
import android.os.Bundle;
import android.util.Log;
import android.widget.ScrollView;
import android.widget.TextView;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        try {
            registerPlugin(ApkUpdaterPlugin.class);
            super.onCreate(savedInstanceState);
            try {
                EdgeToEdge.enable(this);
            } catch (Throwable t) {
                Log.w("MayaVyuh", "EdgeToEdge setup skipped", t);
            }
        } catch (Throwable t) {
            Log.e("MayaVyuh", "Startup crash", t);
            ScrollView scroll = new ScrollView(this);
            scroll.setBackgroundColor(Color.parseColor("#04050a"));
            TextView tv = new TextView(this);
            tv.setTextColor(Color.parseColor("#ff6b6b"));
            tv.setTextSize(12f);
            tv.setPadding(32, 64, 32, 64);
            tv.setText("MayaVyuh Startup Error:\n\n" + Log.getStackTraceString(t));
            scroll.addView(tv);
            setContentView(scroll);
        }
    }
}
