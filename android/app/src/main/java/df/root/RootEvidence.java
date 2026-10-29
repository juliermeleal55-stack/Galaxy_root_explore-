package df.root;

/** Strict parsing for root identity and HZH4 KernelSU evidence recovered from /dev. */
public final class RootEvidence {
    private RootEvidence() {}

    public static boolean isZero(String value) {
        return value != null && "0".equals(value.trim());
    }

    public static boolean isKsuRcZero(String value) {
        return value != null && "DFKSU_RC=0".equals(value.trim());
    }

    public static boolean isKsuCoreRcZero(String value) {
        return value != null && "DFKSU_CORE_RC=0".equals(value.trim());
    }

    public static boolean isKsuDeployRcZero(String value) {
        return value != null && "DFKSU_DEPLOY_RC=0".equals(value.trim());
    }

    public static boolean isRootChannelReady(String value) {
        return value != null && "READY=1".equals(value.trim());
    }

    /** Require the pinned HZH4 kko to report 32601/UAPI 2 with the LKM flag. */
    public static boolean isKsuInfo(String value) {
        if (value == null) return false;
        boolean version = false;
        boolean uapi = false;
        boolean lkm = false;
        for (String line : value.split("\\R", -1)) {
            if (line.equals("version: 32601")) version = true;
            if (line.equals("uapi_version: 2")) uapi = true;
            if (line.equals("lkm: true")) lkm = true;
        }
        return version && uapi && lkm;
    }
}
