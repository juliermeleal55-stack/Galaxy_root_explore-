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

    @Test
    public void onlyFreshLoaderSuccessRecordIsAccepted() {
        assertTrue(RootEvidence.isKsuRcZero("DFKSU_RC=0\n"));
        assertFalse(RootEvidence.isKsuRcZero("DFKSU_RC=94"));
        assertFalse(RootEvidence.isKsuRcZero("DFKSU_RC=00"));
        assertFalse(RootEvidence.isKsuRcZero("0"));
        assertFalse(RootEvidence.isKsuRcZero(null));
        assertFalse(RootEvidence.isKsuRcZero("DFKSU_RC=0\nDFKSU_RC=94"));
    }

    @Test
    public void coreLoaderHasAnIndependentExactSuccessRecord() {
        assertTrue(RootEvidence.isKsuCoreRcZero("DFKSU_CORE_RC=0\n"));
        assertFalse(RootEvidence.isKsuCoreRcZero("DFKSU_CORE_RC=94"));
        assertFalse(RootEvidence.isKsuCoreRcZero("DFKSU_CORE_RC=00"));
        assertFalse(RootEvidence.isKsuCoreRcZero("DFKSU_RC=0"));
        assertFalse(RootEvidence.isKsuCoreRcZero("DFKSU_CORE_RC=0\nerror"));
        assertFalse(RootEvidence.isKsuCoreRcZero(null));
    }

    @Test
    public void deploymentAlsoRequiresItsOwnExactZero() {
        assertTrue(RootEvidence.isKsuDeployRcZero("DFKSU_DEPLOY_RC=0\n"));
        assertFalse(RootEvidence.isKsuDeployRcZero("DFKSU_DEPLOY_RC=19"));
        assertFalse(RootEvidence.isKsuDeployRcZero("DFKSU_RC=0"));
        assertFalse(RootEvidence.isKsuDeployRcZero("DFKSU_DEPLOY_RC=0\nerror"));
        assertFalse(RootEvidence.isKsuDeployRcZero(null));
    }

    @Test
    public void rootChannelReadinessIsExact() {
        assertTrue(RootEvidence.isRootChannelReady("READY=1\n"));
        assertFalse(RootEvidence.isRootChannelReady("READY=0"));
        assertFalse(RootEvidence.isRootChannelReady("READY=1\nREADY=0"));
        assertFalse(RootEvidence.isRootChannelReady("READY=1 extra"));
        assertFalse(RootEvidence.isRootChannelReady(null));
    }

    @Test
    public void hzh4KsuInfoRequiresEveryExactLine() {
        assertTrue(RootEvidence.isKsuInfo(
                "version: 32601\nuapi_version: 2\nlkm: true\n"));
        assertTrue(RootEvidence.isKsuInfo(
                "lkm: true\nother: diagnostic\nversion: 32601\nuapi_version: 2\n"));
        assertFalse(RootEvidence.isKsuInfo("version: 32601\nuapi_version: 2\n"));
        assertFalse(RootEvidence.isKsuInfo(
                "version: 0\nuapi_version: 2\nlkm: true\n"));
        assertFalse(RootEvidence.isKsuInfo(
                "version: 32601\nuapi_version: 99\nlkm: true\n"));
        assertFalse(RootEvidence.isKsuInfo(
                "version: 32601\nuapi_version: 2\nlkm: true extra\n"));
        assertFalse(RootEvidence.isKsuInfo(
                "version: 32601\nuapi_version: 2\nlkm: true \n"));
        assertFalse(RootEvidence.isKsuInfo(null));
    }
}
