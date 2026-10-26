package df.root;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class RootEvidenceTest {
    @Test
    public void onlyExactZeroIsAccepted() {
        assertTrue(RootEvidence.isZero("0"));
        assertTrue(RootEvidence.isZero(" 0\n"));
        assertFalse(RootEvidence.isZero("00"));
        assertFalse(RootEvidence.isZero("uid=0"));
        assertFalse(RootEvidence.isZero("2000"));
        assertFalse(RootEvidence.isZero(""));
        assertFalse(RootEvidence.isZero(null));
    }
}
