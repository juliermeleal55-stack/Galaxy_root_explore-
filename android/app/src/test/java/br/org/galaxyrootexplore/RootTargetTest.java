package br.org.galaxyrootexplore;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class RootTargetTest {
    private RootTarget.Evaluation exact() {
        return RootTarget.evaluate("SM-G990E", "r9s", "G990EXXSOHZH4",
                "5.4.242-32179049-abG990EXXSOHZH4", "16", "36", "2026-08-05", "arm64-v8a");
    }

    @Test
    public void exactS21FeHzH4TargetIsEnabled() {
        assertTrue(exact().isTargetSupported());
        assertTrue(exact().getReasons().isEmpty());
    }

    @Test
    public void android15GyI3RemainsBlocked() {
        RootTarget.Evaluation result = RootTarget.evaluate("SM-G990E", "r9s", "G990EXXSIGYI3",
                "5.4.242-30976065-abG990EXXSIGYI3", "15", "35", "2026-08-05", "arm64-v8a");
        assertFalse(result.isTargetSupported());
        assertTrue(result.getReasons().size() >= 3);
    }

    @Test
    public void snapdragonAndSimilarModelsAreBlocked() {
        assertFalse(RootTarget.evaluate("SM-G990B", "r9q", "G990EXXSOHZH4",
                "5.4.242-32179049-abG990EXXSOHZH4", "16", "36", "2026-08-05", "arm64-v8a").isTargetSupported());
        assertFalse(RootTarget.evaluate("SM-G991B", "o1s", "G990EXXSOHZH4",
                "5.4.242-32179049-abG990EXXSOHZH4", "16", "36", "2026-08-05", "arm64-v8a").isTargetSupported());
    }

    @Test
    public void sameFirmwareWithDifferentKernelIsBlocked() {
        assertFalse(RootTarget.evaluate("SM-G990E", "r9s", "G990EXXSOHZH4",
                "5.4.242-other", "16", "36", "2026-08-05", "arm64-v8a").isTargetSupported());
    }

    @Test
    public void differentSecurityPatchIsBlocked() {
        RootTarget.Evaluation result = RootTarget.evaluate("SM-G990E", "r9s", "G990EXXSOHZH4",
                "5.4.242-32179049-abG990EXXSOHZH4", "16", "36", "2026-09-05", "arm64-v8a");
        assertFalse(result.isTargetSupported());
        assertTrue(result.getReasons().stream().anyMatch(reason -> reason.contains("2026-08-05")));
    }

    @Test
    public void carrierProfilesAreBlocked() {
        String[] models = {"SM-G990U", "SM-G990U1", "SM-G990W"};
        for (String model : models) {
            assertFalse(RootTarget.evaluate(model, "r9s", "G990EXXSOHZH4",
                    "5.4.242-32179049-abG990EXXSOHZH4", "16", "36", "2026-08-05", "arm64-v8a")
                    .isTargetSupported());
        }
    }

    @Test
    public void unreadableKernelIsReportedAndBlocked() {
        RootTarget.Evaluation result = RootTarget.evaluate("SM-G990E", "r9s", "G990EXXSOHZH4",
                "", "16", "36", "2026-08-05", "arm64-v8a");
        assertFalse(result.isTargetSupported());
        assertTrue(result.getReasons().stream().anyMatch(reason -> reason.contains("Não foi possível")));
    }

    @Test
    public void whitespaceAndModelCaseAreNormalized() {
        assertTrue(RootTarget.evaluate(" sm-g990e ", " R9S ", " G990EXXSOHZH4 ",
                " 5.4.242-32179049-abG990EXXSOHZH4 ", " 16 ", " 36 ", " 2026-08-05 ", " arm64-v8a ")
                .isTargetSupported());
    }

    @Test
    public void managerPackageAndVersionRemainPinned() {
        assertEquals("me.weishu.kernelsu", RootTarget.MANAGER_PACKAGE);
        assertEquals(32601L, RootTarget.MANAGER_VERSION);
    }
}
