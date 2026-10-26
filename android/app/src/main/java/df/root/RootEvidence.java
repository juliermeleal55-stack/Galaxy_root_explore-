package df.root;

/** Strict parsing for root id and loader exit evidence recovered from /dev. */
public final class RootEvidence {
    private RootEvidence() {}

    public static boolean isZero(String value) {
        return value != null && "0".equals(value.trim());
    }
}
