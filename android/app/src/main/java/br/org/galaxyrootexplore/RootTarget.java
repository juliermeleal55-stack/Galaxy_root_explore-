package br.org.galaxyrootexplore;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;

/** Exact, fail-closed target for the experimental S21 FE HZH4 V12 port. */
public final class RootTarget {
    public static final String MODEL = "SM-G990E";
    public static final String CODENAME = "r9s";
    public static final String FIRMWARE = "G990EXXSOHZH4";
    public static final String KERNEL = "5.4.242-32179049-abG990EXXSOHZH4";
    public static final String ANDROID = "16";
    public static final String SECURITY_PATCH = "2026-08-05";
    public static final String ABI = "arm64-v8a";
    public static final String MANAGER_PACKAGE = "me.weishu.kernelsu";
    public static final long MANAGER_VERSION = 32601L;

    private RootTarget() {}

    public static Evaluation evaluate(String model, String codename, String firmware,
                                      String kernel, String androidRelease, String sdk,
                                      String securityPatch, String abi) {
        List<String> reasons = new ArrayList<>();
        if (!MODEL.equalsIgnoreCase(clean(model))) reasons.add("Modelo diferente de SM-G990E.");
        if (!CODENAME.equals(clean(codename).toLowerCase(Locale.ROOT))) reasons.add("Codinome diferente de r9s.");
        if (!FIRMWARE.equals(clean(firmware))) reasons.add("Firmware não é G990EXXSOHZH4.");
        if (clean(kernel).isEmpty()) reasons.add("Não foi possível ler a versão do kernel.");
        else if (!KERNEL.equals(clean(kernel))) reasons.add("Kernel não corresponde ao perfil HZH4 32179049.");
        if (!ANDROID.equals(clean(androidRelease)) || !"36".equals(clean(sdk))) reasons.add("O executor exige Android 16 / API 36.");
        if (!SECURITY_PATCH.equals(clean(securityPatch))) reasons.add("O executor exige o patch de segurança 2026-08-05.");
        if (!ABI.equals(clean(abi))) reasons.add("O executor exige arm64-v8a.");
        return new Evaluation(reasons);
    }

    private static String clean(String value) {
        return value == null ? "" : value.trim();
    }

    public static final class Evaluation {
        private final List<String> reasons;

        Evaluation(List<String> reasons) {
            this.reasons = Collections.unmodifiableList(new ArrayList<>(reasons));
        }

        public boolean isTargetSupported() {
            return reasons.isEmpty();
        }

        public List<String> getReasons() {
            return reasons;
        }
    }
}
