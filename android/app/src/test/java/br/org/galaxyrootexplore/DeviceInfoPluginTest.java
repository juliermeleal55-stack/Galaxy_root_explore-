package br.org.galaxyrootexplore;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

public class DeviceInfoPluginTest {
    @Test
    public void lockedSignalsTakePrecedence() {
        assertEquals("locked", DeviceInfoPlugin.bootloaderState("1", "unlocked"));
        assertEquals("locked", DeviceInfoPlugin.bootloaderState("0", "locked"));
    }

    @Test
    public void unlockedRequiresNoLockedSignal() {
        assertEquals("unlocked", DeviceInfoPlugin.bootloaderState("0", ""));
        assertEquals("unlocked", DeviceInfoPlugin.bootloaderState("", "unlocked"));
    }

    @Test
    public void missingStateIsUnknownRatherThanUnlocked() {
        assertEquals("unknown", DeviceInfoPlugin.bootloaderState("", ""));
        assertEquals("unknown", DeviceInfoPlugin.bootloaderState("unexpected", "unknown"));
    }
}
