package br.org.galaxyrootexplore;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class RootTargetTest {
    private RootTarget.Evaluation exact() {
        return RootTarget.evaluate("SM-S926B", "e2s", "S926BXXUHEZIF",
                "6.1.162-android14-11", "17", "37", "arm64-v8a");
    }

    @Test
    public void exactS24PlusEzifTargetIsEnabled() {
        assertTrue(exact().isTargetSupported());
        assertTrue(exact().getReasons().isEmpty());
        assertEquals(32687L, RootTarget.MANAGER_VERSION);
    }

    @Test
    public void fullRuntimeReleaseWithSuffixIsAccepted() {
        assertTrue(RootTarget.evaluate("SM-S926B", "e2s", "S926BXXUHEZIF",
                "6.1.162-android14-11-g12345678-abS926BXXUHEZIF",
                "17", "37", "arm64-v8a").isTargetSupported());
    }

    @Test
    public void otherS24ModelsAndOldHzH4AreBlocked() {
        assertFalse(RootTarget.evaluate("SM-S921B", "e1s", "S926BXXUHEZIF",
                "6.1.162-android14-11", "17", "37", "arm64-v8a").isTargetSupported());
        assertFalse(RootTarget.evaluate("SM-S926U", "e2q", "S926BXXUHEZIF",
                "6.1.162-android14-11", "17", "37", "arm64-v8a").isTargetSupported());
        assertFalse(RootTarget.evaluate("SM-G990E", "r9s", "G990EXXSOHZH4",
                "5.4.242-32179049-abG990EXXSOHZH4", "16", "36", "arm64-v8a").isTargetSupported());
    }

    @Test
    public void sameFirmwareWithDifferentKernelOrAndroidIsBlocked() {
        assertFalse(RootTarget.evaluate("SM-S926B", "e2s", "S926BXXUHEZIF",
                "6.1.157-android14-11", "17", "37", "arm64-v8a").isTargetSupported());
        assertFalse(RootTarget.evaluate("SM-S926B", "e2s", "S926BXXUHEZIF",
                "6.1.162-android14-110", "17", "37", "arm64-v8a").isTargetSupported());
        assertFalse(RootTarget.evaluate("SM-S926B", "e2s", "S926BXXUHEZIF",
                "6.1.162-android14-11", "16", "36", "arm64-v8a").isTargetSupported());
    }

    @Test
    public void unreadableKernelIsReportedAndBlocked() {
        RootTarget.Evaluation result = RootTarget.evaluate("SM-S926B", "e2s", "S926BXXUHEZIF",
                "", "17", "37", "arm64-v8a");
        assertFalse(result.isTargetSupported());
        assertTrue(result.getReasons().stream().anyMatch(reason -> reason.contains("Não foi possível")));
    }

    @Test
    public void whitespaceAndModelCaseAreNormalized() {
        assertTrue(RootTarget.evaluate(" sm-s926b ", " E2S ", " S926BXXUHEZIF ",
                " 6.1.162-android14-11 ", " 17 ", " 37 ", " arm64-v8a ")
                .isTargetSupported());
    }
}
