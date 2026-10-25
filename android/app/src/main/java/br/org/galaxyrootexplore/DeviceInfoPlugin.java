package br.org.galaxyrootexplore;

import android.os.Build;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.util.Locale;

/**
 * Read-only device diagnostics. No shell escalation, device identifiers,
 * partition access, or system property writes are performed here.
 */
@CapacitorPlugin(name = "DeviceInfo")
public class DeviceInfoPlugin extends Plugin {
    @PluginMethod
    public void read(PluginCall call) {
        JSObject result = new JSObject();
        result.put("model", value(Build.MODEL));
        result.put("codename", value(Build.DEVICE));
        result.put("soc", readSoc());
        result.put("androidRelease", value(Build.VERSION.RELEASE));
        result.put("sdk", String.valueOf(Build.VERSION.SDK_INT));
        result.put("securityPatch", value(Build.VERSION.SECURITY_PATCH));
        result.put("buildId", value(Build.ID));
        result.put("firmware", value(Build.VERSION.INCREMENTAL));
        result.put("buildFingerprint", value(Build.FINGERPRINT));
        result.put("kernelRelease", readFirstLine(new File("/proc/sys/kernel/osrelease")));
        result.put("kernelVersion", readFirstLine(new File("/proc/version")));
        result.put("abi", Build.SUPPORTED_ABIS.length > 0 ? value(Build.SUPPORTED_ABIS[0]) : "");
        result.put("bootloader", readBootloaderState());
        call.resolve(result);
    }

    private String readSoc() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            String soc = value(Build.SOC_MODEL);
            if (!soc.isEmpty() && !"unknown".equalsIgnoreCase(soc)) return soc;
        }
        String property = firstProperty("ro.hardware.chipname", "ro.hardware", "ro.product.board");
        return property.isEmpty() ? value(Build.HARDWARE) : property;
    }

    private String readBootloaderState() {
        String flashLocked = readProperty("ro.boot.flash.locked").toLowerCase(Locale.ROOT);
        String vbmetaState = readProperty("ro.boot.vbmeta.device_state").toLowerCase(Locale.ROOT);
        return bootloaderState(flashLocked, vbmetaState);
    }

    static String bootloaderState(String flashLocked, String vbmetaState) {
        if ("1".equals(flashLocked) || "locked".equals(vbmetaState)) return "locked";
        if ("0".equals(flashLocked) || "unlocked".equals(vbmetaState)) return "unlocked";
        return "unknown";
    }

    private static String firstProperty(String... names) {
        for (String name : names) {
            String result = readProperty(name);
            if (!result.isEmpty() && !"unknown".equalsIgnoreCase(result)) return result;
        }
        return "";
    }

    private static String readProperty(String name) {
        Process process = null;
        try {
            process = new ProcessBuilder("getprop", name).start();
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(process.getInputStream()))) {
                return value(reader.readLine());
            }
        } catch (IOException | SecurityException ignored) {
            return "";
        } finally {
            if (process != null) process.destroy();
        }
    }

    private static String readFirstLine(File file) {
        try (BufferedReader reader = new BufferedReader(new FileReader(file))) {
            return value(reader.readLine());
        } catch (IOException | SecurityException ignored) {
            return "";
        }
    }

    private static String value(String input) {
        return input == null ? "" : input.trim();
    }
}
