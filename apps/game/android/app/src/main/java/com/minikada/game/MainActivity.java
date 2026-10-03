package com.minikada.game;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.minikada.iap.MinikIapPlugin;
import com.minikada.storage.MinikStoragePlugin;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Yerel eklentiler npm paketi değil (packages/platform/native/android); köprüden önce elle kaydedilir.
        registerPlugin(MinikStoragePlugin.class);
        registerPlugin(MinikIapPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
