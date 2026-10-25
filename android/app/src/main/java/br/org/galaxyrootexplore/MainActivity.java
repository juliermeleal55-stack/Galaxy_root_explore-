package br.org.galaxyrootexplore;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

import df.root.RootSession;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        registerPlugin(DeviceInfoPlugin.class);
        registerPlugin(RootEnginePlugin.class);
    }

    @Override
    protected void onResume() {
        super.onResume();
        RootSession.foreground = true;
    }

    @Override
    protected void onPause() {
        RootSession.foreground = false;
        super.onPause();
    }
}
