package df.root;

/** One-shot gate between native checkpoints and the property-traffic thread. */
public final class TriggerGate {
    static final String TRIGGER_PHASE = "@phase native_fullclone_exec_trigger";
    private boolean consumed;

    /** Returns true exactly once, only for the complete native trigger phase. */
    public boolean shouldStart(String message) {
        if (consumed || message == null || !TRIGGER_PHASE.equals(message.trim())) return false;
        consumed = true;
        return true;
    }
}
