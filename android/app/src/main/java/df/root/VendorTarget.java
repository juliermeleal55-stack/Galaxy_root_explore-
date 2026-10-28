package df.root;

/** Exact HZH4 vendor metadata, verified from the public G990EXXSOHZH4 image. */
public final class VendorTarget {
    public static final String HZH4_PATH = "/vendor/lib64/libstagefright_flacdec.so";
    public static final long HZH4_EXPECTED_BYTES = 106_120L;
    public static final long DF_SELF_PADDED_BYTES = 10_448L;
    public static final int NATIVE_PATH_BUFFER_BYTES = 48;

    private VendorTarget() {}

    /**
     * Java stat may return zero when SELinux hides vendor metadata from the app.
     * Zero therefore means "unknown here", not an empty file. A nonzero size is
     * authoritative and must exactly match the reviewed HZH4 vendor inventory.
     * The native crash_dump bridge independently probes the expected last block
     * before any write to this target.
     */
    public static long inventoryBackedSize(long observedBytes) {
        if (observedBytes < 0) throw new IllegalArgumentException("negative file size");
        if (observedBytes > 0 && observedBytes != HZH4_EXPECTED_BYTES) {
            throw new IllegalStateException("Tamanho do alvo vendor diverge do inventário HZH4: " + observedBytes + "B");
        }
        return HZH4_EXPECTED_BYTES;
    }
}
