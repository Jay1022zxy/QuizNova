package io.github.jay1022zxy.quiznova;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BankFilesPlugin.class);
        registerPlugin(OfflineTranslationPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
