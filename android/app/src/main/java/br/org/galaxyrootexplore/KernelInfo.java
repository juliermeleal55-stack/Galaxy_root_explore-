package br.org.galaxyrootexplore;

import java.io.BufferedReader;
import java.io.FileReader;
import java.io.IOException;
import java.io.InputStreamReader;

/** Reads the running kernel release without root or shell escalation. */
public final class KernelInfo {
    private KernelInfo() {}

    public static String release() {
        // ART obtains os.version from uname(2). Some Android builds restrict
        // /proc/sys/kernel/osrelease even though the system property works.
        String property = value(System.getProperty("os.version"));
        if (!property.isEmpty()) return property;

        String proc = readFirstLine("/proc/sys/kernel/osrelease");
        if (!proc.isEmpty()) return proc;

        Process process = null;
        try {
            process = new ProcessBuilder("/system/bin/uname", "-r").start();
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(process.getInputStream()))) {
                return value(reader.readLine());
            }
        } catch (IOException | SecurityException ignored) {
            return "";
        } finally {
            if (process != null) process.destroy();
        }
    }

    private static String readFirstLine(String path) {
        try (BufferedReader reader = new BufferedReader(new FileReader(path))) {
            return value(reader.readLine());
        } catch (IOException | SecurityException ignored) {
            return "";
        }
    }

    private static String value(String input) {
        return input == null ? "" : input.trim();
    }
}
