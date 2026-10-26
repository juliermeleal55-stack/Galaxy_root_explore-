package df.root;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import java.nio.charset.StandardCharsets;

import org.junit.Test;

public class VendorTargetTest {
    @Test
    public void ezifTargetFitsRequiredCapacityAndNativePathBuffer() {
        assertTrue(VendorTarget.EZIF_REQUIRED_BYTES >= 7_184L);
        assertTrue(VendorTarget.EZIF_PATH.getBytes(StandardCharsets.UTF_8).length < 64);
        assertEquals("/vendor/lib64/libstagefright_flacdec.so", VendorTarget.EZIF_PATH);
        assertEquals(10_448L, VendorTarget.EZIF_REQUIRED_BYTES);
    }

    @Test
    public void unknownStatUsesMinimumButVisibleUndersizeFails() {
        assertEquals(VendorTarget.EZIF_REQUIRED_BYTES, VendorTarget.requiredTargetSize(0));
        assertEquals(VendorTarget.EZIF_REQUIRED_BYTES,
                VendorTarget.requiredTargetSize(VendorTarget.EZIF_REQUIRED_BYTES));
        assertEquals(VendorTarget.EZIF_REQUIRED_BYTES, VendorTarget.requiredTargetSize(106_120L));
        try {
            VendorTarget.requiredTargetSize(7_184L - 16L);
            fail("an undersized EZIF vendor target must not be accepted");
        } catch (IllegalStateException expected) {
            assertTrue(expected.getMessage().contains("capacidade mínima"));
        }
    }
}
