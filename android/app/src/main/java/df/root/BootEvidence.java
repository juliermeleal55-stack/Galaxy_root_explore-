package df.root;

import java.io.File;
import java.io.FileInputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/**
 * Bootloader/kernel verdict for the <em>previous</em> boot, readable without root.
 *
 * <p>The exploit keeps dying after uid 0 and the app never sees a kernel line
 * that explains it. The first stage has no such blind spot: the bootloader
 * records why the device left the last boot and exports it as
 * {@code ro.boot.bootreason} (Samsung numeric class), {@code sys.boot.reason}
 * (the canonical {@code reboot,<reason>} string) and duplicated
 * {@code androidboot.*} fields in {@code /proc/cmdline}. Reading those costs one
 * property lookup and one file read, changes nothing about the chain, and
 * separates the three remaining hypotheses:
 *
 * <ul>
 *   <li>a kernel panic / hard lockup (bootloader reports a watchdog or a
 *       kernel-fault class, and pstore holds the tail),</li>
 *   <li>a secure-monitor reset (RKP/KDP/DEFEX style reason, no pstore tail),</li>
 *   <li>a clean shutdown request from userspace (reason is plain
 *       {@code reboot} / {@code userrequested}).</li>
 * </ul>
 *
 * <p>The class is reported raw and never decoded into a claim the device did not
 * make: Samsung's numeric codes are not documented outside the bootloader.
 */
public final class BootEvidence {
    /** Properties every Android boot exports, most specific first. */
    private static final String[] PROPS = {
            "sys.boot.reason",
            "ro.boot.bootreason",
            "ro.boot.boot_reason",
            "ro.boot.reboot_reason",
            "persist.sys.boot.reason",
            "ro.boot.verifiedbootstate",
            "ro.boot.warranty_bit",
            "ro.boot.flash.locked",
            "ro.boot.veritymode",
            "ro.boot.hardware.sku",
            "ro.boot.em.status",
    };

    /** Kernel cmdline fields that carry the same verdict through the boot chain. */
    private static final String[] CMDLINE_KEYS = {
            "androidboot.bootreason=",
            "androidboot.boot_reason=",
            "androidboot.reboot_reason=",
            "androidboot.verifiedbootstate=",
            "androidboot.warranty_bit=",
            "androidboot.flash.locked=",
            "androidboot.force_normal_boot=",
            "androidboot.debug_level=",
    };

    private static java.lang.reflect.Method systemPropertyGet;
    private static boolean systemPropertyResolved;

    private BootEvidence() {}

    /** True when the bootloader gave us a reason class for the previous boot. */
    public static boolean hasReason(String text) {
        if (text == null) return false;
        for (String line : text.split("\\R")) {
            int at = line.indexOf('=');
            if (at <= 0) continue;
            String key = line.substring(0, at);
            String value = line.substring(at + 1).trim();
            if (value.isEmpty()) continue;
            if (key.endsWith("bootreason") || key.endsWith("boot.reason")
                    || key.endsWith("reboot_reason")) {
                return true;
            }
        }
        return false;
    }

    /** One short line for the log/console, safe on any device. */
    public static String summary() {
        List<String> lines = lines(4096);
        for (String line : lines) {
            int at = line.indexOf('=');
            if (at <= 0) continue;
            String key = line.substring(0, at);
            String value = line.substring(at + 1).trim();
            if (value.isEmpty()) continue;
            if (!key.endsWith("bootreason") && !key.endsWith("boot.reason")
                    && !key.endsWith("reboot_reason")) {
                continue;
            }
            return key + "=" + value;
        }
        return "";
    }

    /** Full, unparsed evidence block for the on-screen panel. */
    public static String describe() {
        List<String> lines = lines(8192);
        if (lines.isEmpty()) return "motivo do último boot não legível sem root\n";
        StringBuilder out = new StringBuilder();
        for (String line : lines) {
            out.append(line).append('\n');
        }
        return out.toString();
    }

    private static List<String> lines(int maxChars) {
        List<String> out = new ArrayList<>();
        int budget = maxChars;
        for (String key : PROPS) {
            String value = property(key);
            if (value == null) continue;
            value = value.trim();
            if (value.isEmpty()) continue;
            if (value.length() > 200) value = value.substring(0, 200) + "…";
            String line = key + "=" + value;
            out.add(line);
            budget -= line.length();
            if (budget <= 0) return out;
        }
        String cmdline = readCmdline();
        if (!cmdline.isEmpty()) {
            for (String key : CMDLINE_KEYS) {
                int at = cmdline.indexOf(key);
                if (at < 0) continue;
                int end = cmdline.indexOf(' ', at);
                String field = end < 0 ? cmdline.substring(at) : cmdline.substring(at, end);
                if (field.length() > 200) field = field.substring(0, 200) + "…";
                String line = "cmdline:" + field;
                out.add(line);
                budget -= line.length();
                if (budget <= 0) return out;
            }
        }
        return out;
    }

    private static String readCmdline() {
        try {
            File file = new File("/proc/cmdline");
            if (!file.isFile() || !file.canRead()) return "";
            try (FileInputStream in = new FileInputStream(file)) {
                byte[] buffer = new byte[8192];
                int read = in.read(buffer);
                if (read <= 0) return "";
                return new String(buffer, 0, read, StandardCharsets.UTF_8).replace('\0', ' ').trim();
            }
        } catch (Exception ignored) {
            return "";
        }
    }

    private static String property(String key) {
        if (!resolveSystemProperty()) return null;
        try {
            Object value = systemPropertyGet.invoke(null, key);
            return value == null ? null : value.toString();
        } catch (Throwable ignored) {
            return null;
        }
    }

    private static synchronized boolean resolveSystemProperty() {
        if (systemPropertyResolved) return systemPropertyGet != null;
        systemPropertyResolved = true;
        try {
            Class<?> cls = Class.forName("android.os.SystemProperties");
            systemPropertyGet = cls.getMethod("get", String.class);
        } catch (Throwable ignored) {
            systemPropertyGet = null;
        }
        return systemPropertyGet != null;
    }
}
