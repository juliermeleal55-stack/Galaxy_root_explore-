package df.root;

import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Strict parsing of the df_self trace captured from the kernel log.
 *
 * <p>The pinned df_self module returns insmod rc=0 on several failure paths
 * (kallsyms scan missed, symbol lookup failed) and prints its mitigation claims
 * even when the underlying write failed, so rc=0 alone is not evidence. This
 * parser requires the symbol-resolution line, rejects the known scan-failure
 * marker and checks the address/delta relation that the pinned module computes.
 * The effect gates (SELinux/swappiness/dfWB) remain mandatory and are checked
 * separately by {@link ExploitRunner}.
 *
 * <p>The unsigned 64-bit helpers are implemented locally because
 * {@code Long.parseUnsignedLong}/{@code Long.compareUnsigned} are API 26+ while
 * this app builds with {@code minSdk 24}.
 */
public final class DfSelfEvidence {
    private DfSelfEvidence() {}

    public static final String KLN_MARKER = "dfs: kln @ ";
    public static final String SCAN_MISSED = "dfs: kln scan missed both passes";
    public static final String PERMISSIVE = "dfs: permissive set";
    public static final String SWAPPINESS = "dfs: swappiness 0";
    public static final String WB_CLOSED = "dfs: wb closed";

    /** The pinned df_self computes delta = kln + 0x3ff0000000. */
    private static final long KLN_DELTA_OFFSET = 0x3ff0000000L;
    /** arm64 Android kernel text lives in the high canonical range. */
    private static final long KERNEL_TEXT_MIN = 0xffffff8000000000L;

    private static final Pattern KLN_LINE = Pattern.compile(
            "dfs: kln @ ([0-9a-fA-F]+) \\(text-base ([0-9a-fA-F]+), delta (-?[0-9]+)\\)");

    public static final class Result {
        public boolean klnReported;
        public boolean klnAddressPlausible;
        public boolean klnDeltaConsistent;
        public boolean permissiveClaimed;
        public boolean swappinessClaimed;
        public boolean writebackClaimed;
        public boolean scanMissed;
        public String detail = "";

        public boolean ok() {
            return klnReported && klnAddressPlausible && klnDeltaConsistent
                    && permissiveClaimed && swappinessClaimed && writebackClaimed
                    && !scanMissed;
        }
    }

    /** Up to 16 hex digits into the 64-bit pattern (wraps like the module). */
    private static long parseUnsignedHex(String text) {
        if (text.length() > 16) throw new NumberFormatException("hex too long: " + text);
        long value = 0;
        for (int i = 0; i < text.length(); i++) {
            int digit = Character.digit(text.charAt(i), 16);
            if (digit < 0) throw new NumberFormatException("invalid hex: " + text);
            value = (value << 4) | digit;
        }
        return value;
    }

    /** Unsigned {@code a >= b} without Long.compareUnsigned (API 26+). */
    private static boolean unsignedGreaterOrEqual(long a, long b) {
        return (a ^ Long.MIN_VALUE) >= (b ^ Long.MIN_VALUE);
    }

    public static Result parse(String trace) {
        Result result = new Result();
        if (trace == null || trace.isEmpty()) {
            result.detail = "trace is empty";
            return result;
        }
        result.scanMissed = trace.contains(SCAN_MISSED);
        result.permissiveClaimed = trace.contains(PERMISSIVE);
        result.swappinessClaimed = trace.contains(SWAPPINESS);
        result.writebackClaimed = trace.contains(WB_CLOSED);

        Matcher matcher = KLN_LINE.matcher(trace);
        if (!matcher.find()) {
            result.detail = "kln line absent";
            return result;
        }
        result.klnReported = true;
        try {
            long address = parseUnsignedHex(matcher.group(1));
            long base = parseUnsignedHex(matcher.group(2));
            long delta = Long.parseLong(matcher.group(3));
            result.klnAddressPlausible = unsignedGreaterOrEqual(address, KERNEL_TEXT_MIN);
            result.klnDeltaConsistent = delta == address + KLN_DELTA_OFFSET
                    && unsignedGreaterOrEqual(base, KERNEL_TEXT_MIN);
            result.detail = String.format(Locale.US,
                    "kln=0x%016x base=0x%016x delta=%d permissive=%b swappiness=%b wb=%b missed=%b",
                    address, base, delta, result.permissiveClaimed,
                    result.swappinessClaimed, result.writebackClaimed, result.scanMissed);
        } catch (NumberFormatException error) {
            result.klnReported = false;
            result.detail = "kln line unparsable";
        }
        return result;
    }
}
