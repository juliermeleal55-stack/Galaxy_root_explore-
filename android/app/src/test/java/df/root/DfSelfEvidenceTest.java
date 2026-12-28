package df.root;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class DfSelfEvidenceTest {
    private static final String KLN =
            "dfs: kln @ ffffffc012345678 (text-base ffffffc000010000, delta 36984440)";

    private static String fullTrace() {
        return KLN + "\n"
                + "dfs: permissive set\n"
                + "dfs: swappiness 0\n"
                + "dfs: wb closed\n";
    }

    @Test
    public void completeTraceIsAccepted() {
        DfSelfEvidence.Result result = DfSelfEvidence.parse(fullTrace());
        assertTrue(result.detail, result.ok());
        assertTrue(result.klnReported);
        assertTrue(result.klnAddressPlausible);
        assertTrue(result.klnDeltaConsistent);
        assertTrue(result.permissiveClaimed);
        assertTrue(result.swappinessClaimed);
        assertTrue(result.writebackClaimed);
    }

    @Test
    public void scanFailureMarkerIsRejected() {
        DfSelfEvidence.Result result = DfSelfEvidence.parse(
                "dfs: kln scan missed both passes\n" + fullTrace());
        assertFalse(result.ok());
        assertTrue(result.scanMissed);
    }

    @Test
    public void missingKlnLineIsRejected() {
        DfSelfEvidence.Result result = DfSelfEvidence.parse(
                "dfs: permissive set\n dfs: swappiness 0\n dfs: wb closed\n");
        assertFalse(result.ok());
        assertFalse(result.klnReported);
    }

    @Test
    public void inconsistentDeltaIsRejected() {
        DfSelfEvidence.Result result = DfSelfEvidence.parse(
                "dfs: kln @ ffffffc012345678 (text-base ffffffc000010000, delta 36984441)\n"
                        + "dfs: permissive set\n dfs: swappiness 0\n dfs: wb closed\n");
        assertFalse(result.ok());
        assertFalse(result.klnDeltaConsistent);
    }

    @Test
    public void nonKernelAddressIsRejected() {
        DfSelfEvidence.Result result = DfSelfEvidence.parse(
                "dfs: kln @ 12345678 (text-base ffffffc000010000, delta 36984440)\n"
                        + "dfs: permissive set\n dfs: swappiness 0\n dfs: wb closed\n");
        assertFalse(result.ok());
        assertFalse(result.klnAddressPlausible);
    }

    @Test
    public void missingClaimIsRejected() {
        DfSelfEvidence.Result result = DfSelfEvidence.parse(
                KLN + "\n dfs: swappiness 0\n dfs: wb closed\n");
        assertFalse(result.ok());
        assertFalse(result.permissiveClaimed);
    }

    @Test
    public void emptyOrNullTraceIsRejected() {
        assertFalse(DfSelfEvidence.parse(null).ok());
        assertFalse(DfSelfEvidence.parse("").ok());
    }
}
