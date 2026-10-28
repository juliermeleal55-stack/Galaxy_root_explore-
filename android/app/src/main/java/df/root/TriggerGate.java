package df.root;

/** One-shot gate between native checkpoints and the property-traffic thread. */
public final class TriggerGate {
    static final String TRIGGER_PHASE = "@phase native_dfself_broker_trigger";
    static final String CLEANUP_PHASE = "@phase native_cleanup";
    private boolean consumed;

    /** Stops property writers before every native cleanup, including failures. */
    public boolean shouldStop(String message) {
        return message != null && CLEANUP_PHASE.equals(message.trim());
    }

    /** Returns true exactly once, only for the complete native trigger phase. */
    public boolean shouldStart(String message) {
        if (consumed || message == null || !TRIGGER_PHASE.equals(message.trim())) return false;
        consumed = true;
        return true;
    }
}
