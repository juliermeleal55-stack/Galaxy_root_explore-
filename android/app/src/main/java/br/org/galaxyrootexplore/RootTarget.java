package br.org.galaxyrootexplore;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;

/** Exact, fail-closed target for the separate SM-S926B EZIF test build. */
public final class RootTarget {
    public static final String MODEL = "SM-S926B";
    public static final String CODENAME = "e2s";
    public static final String FIRMWARE = "S926BXXUHEZIF";
    public static final String KERNEL = "6.1.162-android14-11";
    public static final String ANDROID = "17";
    public static final String SDK = "37";
    public static final String ABI = "arm64-v8a";
    public static final long MANAGER_VERSION = 32687L;

    private RootTarget() {}

    public static boolean kernelMatches(String kernel) {
        String release = clean(kernel);
        return release.equals(KERNEL) || release.startsWith(KERNEL + "-");
    }

    public static Evaluation evaluate(String model, String codename, String firmware,
                                      String kernel, String androidRelease, String sdk,
                                      String abi) {
        List<String> reasons = new ArrayList<>();
        if (!MODEL.equalsIgnoreCase(clean(model))) reasons.add("Modelo diferente de SM-S926B.");
        if (!CODENAME.equals(clean(codename).toLowerCase(Locale.ROOT))) reasons.add("Codinome diferente de e2s.");
        if (!FIRMWARE.equals(clean(firmware))) reasons.add("Firmware não é S926BXXUHEZIF.");
        if (clean(kernel).isEmpty()) reasons.add("Não foi possível ler a versão do kernel.");
        else if (!kernelMatches(kernel)) reasons.add("Kernel não corresponde ao KMI EZIF 6.1.162-android14-11.");
        if (!ANDROID.equals(clean(androidRelease)) || !SDK.equals(clean(sdk))) reasons.add("O executor exige Android 17 / API 37.");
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
