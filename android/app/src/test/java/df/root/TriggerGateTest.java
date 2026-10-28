package df.root;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class TriggerGateTest {
    @Test
    public void exactNativePhaseStartsTrafficOnce() {
        TriggerGate gate = new TriggerGate();
        assertTrue(gate.shouldStart("@phase native_dfself_broker_trigger\n"));
        assertFalse(gate.shouldStart("@phase native_dfself_broker_trigger\n"));
        assertFalse(gate.shouldStart("@phase native_dfself_broker_trigger"));
    }

    @Test
    public void patchingAndLaterPhasesDoNotStartTraffic() {
        TriggerGate gate = new TriggerGate();
        assertFalse(gate.shouldStart("@phase native_patch_vendor_df_self\n"));
        assertFalse(gate.shouldStart("@phase native_settle_hook\n"));
        assertFalse(gate.shouldStart("@phase native_settle_pages\n"));
        assertFalse(gate.shouldStart("@phase native_arm_hook\n"));
        assertFalse(gate.shouldStart("@phase native_hook_armed\n"));
        assertFalse(gate.shouldStart("@phase native_hook_mutex\n"));
        assertFalse(gate.shouldStart("@phase native_hook_fired\n"));
        assertFalse(gate.shouldStart("@phase native_df_self_writeback\n"));
        assertFalse(gate.shouldStart("@phase native_cleanup\n"));
    }

    @Test
    public void exactCleanupPhaseStopsTrafficOnEveryCleanupPath() {
        TriggerGate gate = new TriggerGate();
        assertTrue(gate.shouldStop("@phase native_cleanup\n"));
        assertTrue(gate.shouldStop("@phase native_cleanup"));
        assertFalse(gate.shouldStop("@phase native_cleanup_complete\n"));
        assertFalse(gate.shouldStop("@phase native_cleanup_evil\n"));
        assertFalse(gate.shouldStop(null));
        assertFalse(gate.shouldStop("ordinary output"));
    }

    @Test
    public void malformedLookalikesDoNotConsumeTheGate() {
        TriggerGate gate = new TriggerGate();
        assertFalse(gate.shouldStart(null));
        assertFalse(gate.shouldStart("ordinary output"));
        assertFalse(gate.shouldStart("@phase native_dfself_broker_trigger_evil\n"));
        assertFalse(gate.shouldStart("@phase native_df_self_insmod\n"));
        assertFalse(gate.shouldStart("@phase native_partial_trigger\n"));
        assertFalse(gate.shouldStart("@phase native_sud_exec_trigger\n"));
        assertFalse(gate.shouldStart("@phase native_fullclone_exec_trigger\n"));
        assertTrue(gate.shouldStart("@phase native_dfself_broker_trigger"));
    }
}
