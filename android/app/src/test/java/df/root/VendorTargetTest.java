package df.root;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import java.nio.charset.StandardCharsets;

import org.junit.Test;

public class VendorTargetTest {
    @Test
    public void hzh4TargetFitsModuleAndNativePathBuffer() {
        assertTrue(VendorTarget.HZH4_EXPECTED_BYTES >= VendorTarget.DF_SELF_PADDED_BYTES);
        assertTrue(VendorTarget.HZH4_PATH.getBytes(StandardCharsets.UTF_8).length
                < VendorTarget.NATIVE_PATH_BUFFER_BYTES);
        assertEquals(48, VendorTarget.NATIVE_PATH_BUFFER_BYTES);
        assertEquals("/vendor/lib64/libstagefright_flacdec.so", VendorTarget.HZH4_PATH);
        assertEquals(106_120L, VendorTarget.HZH4_EXPECTED_BYTES);
    }

    @Test
    public void unknownStatUsesInventoryButVisibleMismatchFails() {
        assertEquals(VendorTarget.HZH4_EXPECTED_BYTES, VendorTarget.inventoryBackedSize(0));
        assertEquals(VendorTarget.HZH4_EXPECTED_BYTES,
                VendorTarget.inventoryBackedSize(VendorTarget.HZH4_EXPECTED_BYTES));
        try {
            VendorTarget.inventoryBackedSize(11_512L);
            fail("the undersized HZH4 libstagefrighthw must not be accepted");
        } catch (IllegalStateException expected) {
            assertTrue(expected.getMessage().contains("inventário HZH4"));
        }
    }
}
