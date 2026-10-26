package br.org.galaxyrootexplore;

import android.content.Context;

import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;

/** Small private, persistent diagnostic log; never gates the root preflight. */
final class RootLogStore {
    private static final long MAX_BYTES = 2_000_000L;

    private RootLogStore() {}

    private static File file(Context context) {
        return new File(context.getApplicationContext().getFilesDir(), "s24-ezif-root.log");
    }

    static synchronized void start(Context context) {
        try {
            String header = "* Galaxy Root 0.3.3-s24.1 · SM-S926B EZIF · "
                    + System.currentTimeMillis() + "\n";
            try (FileOutputStream output = new FileOutputStream(file(context), false)) {
                output.write(header.getBytes(StandardCharsets.UTF_8));
            }
        } catch (Exception ignored) {}
    }

    static synchronized void append(Context context, String message) {
        if (message == null || message.isEmpty()) return;
        try {
            File file = file(context);
            if (file.length() > MAX_BYTES) return;
            try (FileOutputStream output = new FileOutputStream(file, true)) {
                output.write(message.getBytes(StandardCharsets.UTF_8));
            }
        } catch (Exception ignored) {}
    }

    static synchronized String savedLog(Context context) {
        try {
            File file = file(context);
            if (!file.isFile() || file.length() > MAX_BYTES + 4096L) return "";
            return new String(Files.readAllBytes(file.toPath()), StandardCharsets.UTF_8);
        } catch (Exception error) {
            return "";
        }
    }
}
