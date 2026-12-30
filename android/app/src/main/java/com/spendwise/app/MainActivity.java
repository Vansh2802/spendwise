package com.spendwise.app;
import android.os.Bundle;
import android.view.WindowManager;
import android.view.View;
import androidx.core.view.*;
import androidx.core.graphics.Insets;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override protected void onCreate(Bundle state) {
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        registerPlugin(LedgerPlugin.class);
        registerPlugin(DevicePlugin.class);
        super.onCreate(state);
        WindowCompat.setDecorFitsSystemWindows(getWindow(),false);
        View root=findViewById(android.R.id.content);
        ViewCompat.setOnApplyWindowInsetsListener(root,(view,insets)->{
            Insets area=insets.getInsets(WindowInsetsCompat.Type.systemBars()|WindowInsetsCompat.Type.displayCutout()|WindowInsetsCompat.Type.ime());
            view.setPadding(area.left,area.top,area.right,area.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
        ViewCompat.requestApplyInsets(root);
    }
}
