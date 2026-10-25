package df.root;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class TriggerGateTest {
    @Test
    public void exactNativePhaseStartsTrafficOnce() {
        TriggerGate gate = new TriggerGate();
        assertTrue(gate.shouldStart("@phase native_df_self_insmod\n"));
        assertFalse(gate.shouldStart("@phase native_df_self_insmod\n"));
        assertFalse(gate.shouldStart("@phase native_df_self_insmod"));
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
    public void malformedLookalikesDoNotConsumeTheGate() {
        TriggerGate gate = new TriggerGate();
        assertFalse(gate.shouldStart(null));
        assertFalse(gate.shouldStart("ordinary output"));
        assertFalse(gate.shouldStart("@phase native_df_self_insmod_evil\n"));
        assertTrue(gate.shouldStart("@phase native_df_self_insmod"));
    }
}
