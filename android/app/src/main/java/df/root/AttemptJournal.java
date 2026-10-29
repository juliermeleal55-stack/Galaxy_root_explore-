package df.root;

import android.content.Context;

import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Crash-phase journal in app-private device-protected storage.
 *
 * A kernel panic destroys the Capacitor log before it can be photographed.
 * Every message is appended and flushed, with periodic fsync; a tiny phase
 * snapshot is synchronously persisted at phase boundaries. These files are
 * diagnostic state only: they cannot start the exploit or execute a command.
 */
public final class AttemptJournal {
    private static final String FILE_NAME = "hzh4-attempt-v1.txt";
    private static final String LOG_FILE_NAME = "hzh4-attempt.log";
    private static final long MAX_LOG_BYTES = 2 * 1024 * 1024;
    private static boolean terminal = false;
    private static long lastLogSync = 0;

    private AttemptJournal() {}

    public static final class Snapshot {
        public final String bootId;
        public final String state;
        public final String phase;
        public final long updatedAt;

        Snapshot(String bootId, String state, String phase, long updatedAt) {
            this.bootId = bootId;
            this.state = state;
            this.phase = phase;
            this.updatedAt = updatedAt;
        }

        boolean interruptedBy(String currentBootId) {
            return "running".equals(state)
                    && !bootId.isEmpty() && !currentBootId.isEmpty()
                    && !bootId.equals(currentBootId);
        }

        String serialize() {
            return String.format(Locale.US,
                    "version=1%nboot=%s%nstate=%s%nphase=%s%nupdated=%d%n",
                    bootId, state, phase, updatedAt);
        }

        static Snapshot parse(String text) {
            Map<String, String> values = new HashMap<>();
            for (String line : text.split("\\n")) {
                int separator = line.indexOf('=');
                if (separator > 0) {
                    values.put(line.substring(0, separator), line.substring(separator + 1));
                }
            }
            if (!"1".equals(values.get("version"))) return null;
            String boot = clean(values.get("boot"), 64);
            String state = clean(values.get("state"), 16);
            String phase = cleanPhase(values.get("phase"));
            if (boot == null || phase == null
                    || !("running".equals(state) || "failed".equals(state)
                            || "complete".equals(state) || "root-only".equals(state)
                            || "cleanup-only".equals(state) || "ksu-no-cleanup".equals(state)
                            || "ksu-core-only".equals(state))) {
                return null;
            }
            try {
                return new Snapshot(boot, state, phase, Long.parseLong(values.get("updated")));
            } catch (Exception ignored) {
                return null;
            }
        }
    }

    public static synchronized void start(Context context) {
        terminal = false;
        lastLogSync = 0;
        if (context != null) {
            try {
                File log = logFile(context);
                new FileOutputStream(log, false).close();
            } catch (Exception ignored) {}
        }
        write(context, "running", "java_preflight");
        appendLog(context, "=== nova tentativa HZH4; log persistente iniciado ===\n");
    }

    public static synchronized void phase(Context context, String phase) {
        if (!terminal) write(context, "running", phase);
    }

    public static synchronized void finish(Context context, String state, String phase) {
        if (!"failed".equals(state) && !"complete".equals(state)
                && !"root-only".equals(state) && !"cleanup-only".equals(state)
                && !"ksu-no-cleanup".equals(state) && !"ksu-core-only".equals(state)) return;
        terminal = true;
        write(context, state, phase);
    }

    /** Handles a native @phase record and returns false for ordinary output. */
    public static boolean nativeCheckpoint(Context context, String message) {
        if (message == null || !message.startsWith("@phase ")) return false;
        String phase = message.substring(7).trim();
        phase(context, phase);
        return true;
    }

    public static Snapshot interruptedAttempt(Context context) {
        Snapshot snapshot = read(context);
        return snapshot != null && snapshot.interruptedBy(currentBootId()) ? snapshot : null;
    }

    public static Snapshot savedAttempt(Context context) {
        return read(context);
    }

    /** Append every UI/native message; fsync periodically and at checkpoints. */
    public static synchronized void appendLog(Context context, String message) {
        if (context == null || message == null || message.isEmpty()) return;
        FileOutputStream output = null;
        try {
            File destination = logFile(context);
            long remaining = MAX_LOG_BYTES - destination.length();
            if (remaining <= 0) return;
            byte[] bytes = message.getBytes(StandardCharsets.UTF_8);
            output = new FileOutputStream(destination, true);
            output.write(bytes, 0, (int) Math.min(bytes.length, remaining));
            output.flush();
            long now = System.currentTimeMillis();
            boolean checkpoint = message.startsWith("@phase ");
            if (checkpoint || now - lastLogSync >= 500) {
                output.getFD().sync();
                lastLogSync = now;
            }
        } catch (Exception ignored) {
            // Logging remains best-effort and cannot control the exploit.
        } finally {
            if (output != null) {
                try { output.close(); } catch (Exception ignored) {}
            }
        }
    }

    public static String savedLog(Context context) {
        try {
            File source = logFile(context);
            if (!source.isFile() || source.length() <= 0 || source.length() > MAX_LOG_BYTES) return "";
            byte[] bytes = Files.readAllBytes(source.toPath());
            return new String(bytes, StandardCharsets.UTF_8);
        } catch (Exception ignored) {
            return "";
        }
    }

    private static void write(Context context, String state, String phase) {
        if (context == null || cleanPhase(phase) == null) return;
        FileOutputStream output = null;
        try {
            String boot = currentBootId();
            if (boot.isEmpty()) return;
            Snapshot snapshot = new Snapshot(boot, state, phase, System.currentTimeMillis());
            File destination = journalFile(context);
            // Keep one inode: rename() requires a directory fsync to survive
            // a kernel panic and previously left an older phase visible.
            output = new FileOutputStream(destination, false);
            output.write(snapshot.serialize().getBytes(StandardCharsets.UTF_8));
            output.getFD().sync();
            output.close();
            output = null;
        } catch (Exception ignored) {
            // Diagnostics must never change the outcome of the native chain.
        } finally {
            if (output != null) {
                try { output.close(); } catch (Exception ignored) {}
            }
        }
    }

    private static Snapshot read(Context context) {
        try {
            byte[] bytes = Files.readAllBytes(journalFile(context).toPath());
            if (bytes.length == 0 || bytes.length > 1024) return null;
            return Snapshot.parse(new String(bytes, StandardCharsets.UTF_8));
        } catch (Exception ignored) {
            return null;
        }
    }

    private static File journalFile(Context context) {
        return new File(directBootFiles(context), FILE_NAME);
    }

    private static File logFile(Context context) {
        return new File(directBootFiles(context), LOG_FILE_NAME);
    }

    private static File directBootFiles(Context context) {
        Context directBoot = context.getApplicationContext().createDeviceProtectedStorageContext();
        return directBoot.getFilesDir();
    }

    private static String currentBootId() {
        try {
            byte[] bytes = Files.readAllBytes(new File("/proc/sys/kernel/random/boot_id").toPath());
            String value = new String(bytes, StandardCharsets.US_ASCII).trim();
            String cleaned = clean(value, 64);
            return cleaned == null ? "" : cleaned;
        } catch (Exception ignored) {
            return "";
        }
    }

    private static String cleanPhase(String value) {
        String phase = clean(value, 64);
        if (phase == null || !phase.matches("[a-z0-9_]+")) return null;
        return phase;
    }

    private static String clean(String value, int maximum) {
        if (value == null) return null;
        String cleaned = value.trim();
        if (cleaned.isEmpty() || cleaned.length() > maximum
                || !cleaned.matches("[A-Za-z0-9_.:-]+")) return null;
        return cleaned;
    }
}
