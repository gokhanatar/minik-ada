package com.minikada.game;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.minikada.iap.MinikIapPlugin;
import com.minikada.storage.MinikStoragePlugin;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // The native plugins are not npm packages (packages/platform/native/android); they are registered manually before the bridge.
        registerPlugin(MinikStoragePlugin.class);
        registerPlugin(MinikIapPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
