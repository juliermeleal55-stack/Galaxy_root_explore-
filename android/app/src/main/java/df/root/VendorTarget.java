package df.root;

/** Fixed E2S vendor path and conservative required capacity for the EZIF test. */
public final class VendorTarget {
    public static final String EZIF_PATH = "/vendor/lib64/libstagefright_flacdec.so";
    public static final long EZIF_REQUIRED_BYTES = 10_448L;

    private VendorTarget() {}

    /**
     * No complete EZIF vendor inventory is claimed. Java stat may return zero
     * when SELinux hides metadata, so zero selects only the minimum capacity
     * required by the reviewed df_self payload. A visible undersized file is
     * rejected. Native code independently probes the final required block and
     * verifies every written block before allowing the load to continue.
     */
    public static long requiredTargetSize(long observedBytes) {
        if (observedBytes < 0) throw new IllegalArgumentException("negative file size");
        if (observedBytes > 0 && observedBytes < EZIF_REQUIRED_BYTES) {
            throw new IllegalStateException("Alvo vendor EZIF menor que a capacidade mínima: " + observedBytes + "B");
        }
        return EZIF_REQUIRED_BYTES;
    }
}
