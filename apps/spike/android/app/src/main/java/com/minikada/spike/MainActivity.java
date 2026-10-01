package com.minikada.spike;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.minikada.storage.MinikStoragePlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(MinikStoragePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
