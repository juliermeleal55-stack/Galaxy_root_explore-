package br.org.galaxyrootexplore;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

import df.root.RootSession;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // BridgeActivity creates the bridge in super.onCreate(). Custom
        // plugins must be added to bridgeBuilder before that happens.
        registerPlugin(DeviceInfoPlugin.class);
        registerPlugin(RootEnginePlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    public void onResume() {
        super.onResume();
        RootSession.foreground = true;
    }

    @Override
    public void onPause() {
        RootSession.foreground = false;
        super.onPause();
    }
}
