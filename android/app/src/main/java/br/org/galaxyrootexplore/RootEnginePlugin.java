package br.org.galaxyrootexplore;

import android.content.Context;
import android.content.pm.PackageInfo;
import android.os.Build;
import android.os.PowerManager;
import android.view.WindowManager;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileReader;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import df.root.AttemptJournal;
import df.root.BootEvidence;
import df.root.ExploitRunner;
import df.root.IReporter;
import df.root.RootSession;

/** Foreground-only, explicit-consent controller for the HZH4 V12 root chain. */
@CapacitorPlugin(name = "RootEngine")
public class RootEnginePlugin extends Plugin {
    private final ExecutorService rootExecutor = Executors.newSingleThreadExecutor();
    private final ExecutorService exploitExecutor = Executors.newSingleThreadExecutor();
    private volatile boolean running = false;
    private PowerManager.WakeLock cpuWakeLock;

    private final IReporter reporter = message -> {
        Context context = getContext();
        AttemptJournal.appendLog(context, message);
        boolean checkpoint = AttemptJournal.nativeCheckpoint(context, message);
        JSObject event = new JSObject();
        event.put("message", checkpoint ? "* fase: " + message.substring(7).trim() + "\n" : message);
        event.put("at", System.currentTimeMillis());
        notifyListeners("rootLog", event);
    };

    @Override
    protected void handleOnResume() {
        RootSession.foreground = true;
    }

    @Override
    protected void handleOnPause() {
        RootSession.foreground = false;
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        call.resolve(status());
    }

    @PluginMethod
    public void getSavedLog(PluginCall call) {
        Context context = getContext();
        JSObject result = new JSObject();
        result.put("log", AttemptJournal.savedLog(context));
        AttemptJournal.Snapshot saved = AttemptJournal.savedAttempt(context);
        AttemptJournal.Snapshot interrupted = AttemptJournal.interruptedAttempt(context);
        result.put("interrupted", interrupted != null);
        if (saved != null) {
            result.put("state", saved.state);
            result.put("phase", saved.phase);
            result.put("updatedAt", saved.updatedAt);
        }
        // hzh4.9 evidence: kernel messages captured during the last attempt and
        // an unprivileged probe for a previous-boot panic record.
        result.put("kernelLog", ExploitRunner.readFlightRecorder(context, 16000));
        result.put("kernelLogAgeSeconds", ExploitRunner.flightRecorderAgeSeconds(context));
        result.put("kernelLogRecorded", ExploitRunner.flightRecorderRan(context));
        result.put("previousBootLog", ExploitRunner.readPreviousBootEvidence(16000));
        // hzh4.10 evidence: the bootloader's verdict on the previous boot. The
        // kernel tail is cut off by whatever takes the device down, but the
        // reason class survives into this boot and costs nothing to read.
        result.put("bootReason", BootEvidence.describe());
        result.put("bootReasonSummary", BootEvidence.summary());
        // hzh4.11: the tail is only the last few kilobytes. The census and the
        // highlights are computed over the whole file, so a captured line that
        // sits earlier in the file can no longer be invisible.
        result.put("kernelLogHighlights", ExploitRunner.flightRecorderHighlights(context, 160));
        result.put("kernelLogHead", ExploitRunner.flightRecorderHead(context, 40));
        result.put("kernelLogCensus", ExploitRunner.flightRecorderCensus(context));
        call.resolve(result);
    }

    @PluginMethod
    public void start(PluginCall call) {
        if (!Boolean.TRUE.equals(call.getBoolean("acceptedRisk", false))) {
            call.reject("Confirmação explícita dos riscos necessária.");
            return;
        }
        if (running) {
            call.reject("Já existe uma cadeia em execução.");
            return;
        }
        if (isRooted()) {
            JSObject result = status();
            result.put("alreadyActive", true);
            call.resolve(result);
            return;
        }
        RootTarget.Evaluation evaluation = evaluation();
        if (!evaluation.isTargetSupported()) {
            call.reject(String.join(" ", evaluation.getReasons()));
            return;
        }
        if (!isCompatibleManagerInstalled()) {
            call.reject("Instale o KernelSU Manager compatível, versionCode 32601, antes de iniciar.");
            return;
        }
        if (isAttemptConsumed()) {
            call.reject("A tentativa deste boot já foi consumida sem uma sessão ativa. Reinicie para limpar o estado antes de tentar novamente.");
            return;
        }
        if (!RootSession.foreground) {
            call.reject("Mantenha o app em primeiro plano durante toda a cadeia.");
            return;
        }
        // The hzh4.10 kernel log is alive and ordinary to the last millisecond
        // and then simply stops: no panic, no Oops, no AVC, no watchdog line. A
        // death the kernel cannot print is one the kernel did not cause, and the
        // cheapest such cause is a supply sag under the chain's heaviest
        // transient load. hzh4.11 refused to start below 50% and the refusal
        // never fired: the capacity property can return "unknown" and the check
        // failed open. A gate that silently passes is worse than no gate, so the
        // reading is now taken from the sticky battery broadcast (the same data
        // the system UI uses) with the property as fallback, and a low reading
        // warns instead of blocking: the risk belongs to whoever presses.
        Battery battery = battery();
        if (battery.level >= 0 && battery.level < 50 && !battery.charging) {
            reporter.report("AVISO: bateria em " + battery.level + "% (" + battery.source
                    + "), sem carregador. Se o aparelho reiniciar sem mensagem no kernel,"
                    + " repita com o carregador conectado: essa e a unica variavel que separa"
                    + " queda de tensao de reset do monitor seguro. Prosseguindo.\n");
        }

        running = true;
        keepScreenOn(true);
        keepCpuAwake(true);
        rootExecutor.execute(this::runChain);
        JSObject result = new JSObject();
        result.put("started", true);
        call.resolve(result);
    }

    private void runChain() {
        Future<Integer> exploit = null;
        boolean nativeStarted = false;
        boolean chainCompleted = false;
        boolean cleanupConfirmed = false;
        Context context = getContext();
        RootSession.rootUidConfirmed = false;
        RootSession.kernelSuConfirmed = false;
        RootSession.rootChannelReady = false;
        RootSession.rootServiceExternal = false;
        AttemptJournal.start(context);
        // Fresh evidence file for this boot; the root recorder appends to it.
        ExploitRunner.resetFlightRecorder(context);
        // Why the previous boot ended is known before anything is executed, so
        // it is recorded first and cannot be lost with the kernel tail.
        Battery battery = battery();
        reporter.report("bateria no inicio da cadeia: " + battery.level + "% via "
                + battery.source + ", status=" + battery.rawStatus
                + ", plugado=" + battery.plugged + "\n");
        String bootReason = BootEvidence.summary();
        reporter.report(bootReason.isEmpty()
                ? "motivo do último boot não legível sem root\n"
                : "último boot encerrado por " + bootReason + "\n");
        try {
            emitStage("preflight", "active", "Alvo HZH4 V12 e Manager 32601 confirmados; validando libbase e mantendo a tela aberta.");
            emitStage("exploit", "active", "Executando DirtyFrag e aguardando o daemon; isso ainda não comprova root.");
            exploit = exploitExecutor.submit(() -> ExploitRunner.run(context, reporter, false));
            nativeStarted = true;

            long deadline = System.currentTimeMillis() + 180_000L;
            boolean daemonReady = false;
            while (System.currentTimeMillis() < deadline) {
                daemonReady = new File("/dev/dfm0").exists();
                if (daemonReady) break;
                if (exploit.isDone()) {
                    int rc = exploit.get();
                    throw new IllegalStateException("DirtyFrag terminou antes do FIFO root externo ficar pronto (rc=" + rc + ").");
                }
                requireForeground("App saiu do primeiro plano; a tentativa foi interrompida antes do daemon.");
                Thread.sleep(250L);
            }
            if (!daemonReady) throw new IllegalStateException("Tempo esgotado aguardando o FIFO root externo.");

            ExploitRunner.checkpoint(reporter, "java_daemon_fifo");
            if (!ExploitRunner.attachRootChannel(reporter)) {
                throw new IllegalStateException("O worker publicou dfm0, mas o FIFO externo não tem readiness exato.");
            }

            // hzh4.9: preserve the kernel timeline before spending the live-hook
            // window on root proof. The recorder is read-only evidence and does
            // not touch the stage, the offsets or the restoration order.
            ExploitRunner.startFlightRecorder(context, reporter);
            ExploitRunner.checkpoint(reporter, "java_flight_recorder");

            ExploitRunner.checkpoint(reporter, "java_root_identity");
            if (!ExploitRunner.confirmRootUid(reporter)) {
                throw new IllegalStateException("O shell não concluiu id -u = 0 com dfROOTED novo; root não será declarado.");
            }
            ExploitRunner.checkpoint(reporter, "java_root_confirmed");
            emitStage("root", "active", "Root uid=0 confirmado; liberando a restauração antes dos gates df_self.");
            ExploitRunner.prepareRootRestoration(reporter);
            requireForeground("Root foi confirmado, mas o app saiu do primeiro plano antes da restauração.");
            emitStage("root", "active", "Daemon fora do estágio; restaurando libbase antes dos gates df_self e do KernelSU.");

            // Do not spend the 300-second live-hook window on dmesg or environment
            // commands. The exec'd FIFO service remains available across restoration.
            ExploitRunner.closeWindow();
            int nativeRc = exploit.get(310, TimeUnit.SECONDS);
            if (nativeRc != 0) throw new IllegalStateException("Restauração nativa terminou com rc=" + nativeRc + ".");
            cleanupConfirmed = true;
            ExploitRunner.checkpoint(reporter, "java_native_restored");
            if (!ExploitRunner.confirmRootUid(reporter)) {
                throw new IllegalStateException("O daemon externo não confirmou uid=0 depois da restauração.");
            }
            ExploitRunner.checkpoint(reporter, "java_cleanup_root_confirmed");
            requireForeground("Root e cleanup foram confirmados, mas o app saiu do primeiro plano antes dos gates df_self.");
            emitStage("root", "active", "Cleanup e segundo uid=0 confirmados; validando o ambiente df_self.");
            if (!ExploitRunner.verifyRootEnvironment(reporter)) {
                throw new IllegalStateException("O canal externo ou as evidências dfWB/SELinux/swappiness não foram confirmados após cleanup.");
            }
            requireForeground("Root, cleanup e ambiente foram confirmados, mas o app saiu do primeiro plano antes do KernelSU.");

            emitStage("kernelsu", "active", "Root e cleanup já confirmados; carregando o kko HZH4 e exigindo 32601/UAPI 2/LKM.");
            if (ExploitRunner.loadKsu(context, reporter)) {
                ExploitRunner.checkpoint(reporter, "java_kernelsu_confirmed");
                ExploitRunner.checkpoint(reporter, "java_complete");
                emitStage("complete", "active", "Root temporário uid=0 e KernelSU 32601/UAPI 2 confirmados até o reboot.");
            } else {
                ExploitRunner.checkpoint(reporter, "java_cleanup_only");
                emitStage("kernelsu", "error", "KernelSU não foi confirmado; root uid=0 e restauração já foram confirmados separadamente.");
                emitStage("complete", "active", "Root uid=0 e cleanup confirmados; KernelSU não confirmado. Consulte o log antes de reiniciar.");
            }
            chainCompleted = true;
        } catch (Throwable error) {
            String message = error.getMessage() == null ? "Falha na cadeia." : error.getMessage();
            reporter.report("\nFALHA: " + message + "\n");
            if (RootSession.rootUidConfirmed) {
                // A post-root error must not erase the earlier real uid=0 proof.
                // The finally block derives root-only vs cleanup-only from
                // the actual native result instead of collapsing both states.
                emitStage("failed", "error", message + " Root uid=0 já havia sido confirmado; verifique cleanup e KernelSU no log.");
                chainCompleted = true;
            } else {
                emitStage("failed", "error", message);
                AttemptJournal.Snapshot last = AttemptJournal.savedAttempt(context);
                AttemptJournal.finish(context, "failed", last == null ? "java_failed" : last.phase);
            }
        } finally {
            if (nativeStarted) {
                try { ExploitRunner.closeWindow(); } catch (Throwable ignored) {}
            }
            if (exploit != null && !cleanupConfirmed) {
                try {
                    if (!exploit.isDone()) {
                        reporter.report("Aguardando a restauração nativa antes de liberar uma nova tentativa.\n");
                    }
                    cleanupConfirmed = exploit.get(310, TimeUnit.SECONDS) == 0;
                } catch (Exception ignored) {}
            }
            if (chainCompleted) {
                String finalState = !RootSession.rootUidConfirmed ? "failed"
                        : !cleanupConfirmed ? "root-only"
                        : RootSession.kernelSuConfirmed ? "complete" : "cleanup-only";
                String finalPhase = !RootSession.rootUidConfirmed ? "java_failed"
                        : !cleanupConfirmed ? "native_cleanup"
                        : RootSession.kernelSuConfirmed ? "java_complete" : "java_cleanup_only";
                AttemptJournal.finish(context, finalState, finalPhase);
            }
            running = false;
            keepScreenOn(false);
            keepCpuAwake(false);
            notifyListeners("rootStatus", status());
        }
    }

    private void requireForeground(String message) {
        if (!RootSession.foreground) throw new IllegalStateException(message);
    }

    private RootTarget.Evaluation evaluation() {
        String abi = Build.SUPPORTED_ABIS.length > 0 ? Build.SUPPORTED_ABIS[0] : "";
        return RootTarget.evaluate(Build.MODEL, Build.DEVICE, Build.VERSION.INCREMENTAL,
                KernelInfo.release(), Build.VERSION.RELEASE,
                String.valueOf(Build.VERSION.SDK_INT), Build.VERSION.SECURITY_PATCH, abi);
    }

    private JSObject status() {
        RootTarget.Evaluation evaluation = evaluation();
        boolean manager = isCompatibleManagerInstalled();
        boolean temporaryRoot = isRooted();
        boolean kernelSu = isKernelSuLoaded();
        JSObject result = new JSObject();
        result.put("supported", evaluation.isTargetSupported() && manager);
        result.put("targetSupported", evaluation.isTargetSupported());
        result.put("model", Build.MODEL);
        result.put("codename", Build.DEVICE);
        result.put("firmware", Build.VERSION.INCREMENTAL);
        result.put("kernelRelease", KernelInfo.release());
        result.put("androidRelease", Build.VERSION.RELEASE);
        result.put("sdk", String.valueOf(Build.VERSION.SDK_INT));
        result.put("abi", Build.SUPPORTED_ABIS.length > 0 ? Build.SUPPORTED_ABIS[0] : "");
        result.put("targetFirmware", RootTarget.FIRMWARE);
        result.put("targetKernel", RootTarget.KERNEL);
        result.put("managerDetected", managerVersion() > 0);
        result.put("managerInstalled", manager);
        result.put("managerVersion", managerVersion());
        result.put("requiredManagerVersion", RootTarget.MANAGER_VERSION);
        result.put("rooted", temporaryRoot);
        result.put("partialRoot", temporaryRoot && !kernelSu);
        result.put("rootLevel", temporaryRoot ? "temporary" : "none");
        result.put("kernelSuLoaded", kernelSu);
        result.put("selinux", selinuxState());
        Battery battery = battery();
        result.put("batteryLevel", battery.level);
        result.put("batterySource", battery.source);
        result.put("charging", battery.charging);
        result.put("running", running);
        result.put("attemptConsumed", isAttemptConsumed());
        AttemptJournal.Snapshot interrupted = AttemptJournal.interruptedAttempt(getContext());
        if (interrupted != null) {
            result.put("interruptedPhase", interrupted.phase);
            result.put("interruptedAt", interrupted.updatedAt);
        }
        JSArray reasons = new JSArray();
        for (String reason : evaluation.getReasons()) reasons.put(reason);
        if (evaluation.isTargetSupported() && !manager)
            reasons.put("KernelSU Manager 32601 compatível não detectado.");
        result.put("reasons", reasons);
        return result;
    }

    private boolean isRooted() {
        // Process-local state is set only by the fresh id -u round trip.
        // Marker files left by an earlier process are not root evidence.
        return RootSession.rootUidConfirmed;
    }

    private boolean isKernelSuLoaded() {
        // Never infer KernelSU from /proc/modules, package installation or files.
        return RootSession.rootUidConfirmed && RootSession.kernelSuConfirmed;
    }

    private boolean isCompatibleManagerInstalled() {
        return managerVersion() == RootTarget.MANAGER_VERSION;
    }

    private long managerVersion() {
        try {
            PackageInfo info = getContext().getPackageManager()
                    .getPackageInfo(RootTarget.MANAGER_PACKAGE, 0);
            return Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode;
        } catch (Exception error) {
            return -1L;
        }
    }

    private boolean isAttemptConsumed() {
        // Include legacy V11 markers so an old attempt in the same boot cannot
        // be inherited. No marker by itself is treated as root evidence.
        String[] markers = {"/dev/dfP0", "/dev/df", "/dev/dfH", "/dev/dfC1",
                "/dev/dfC2", "/dev/dfG0", "/dev/dfX0", "/dev/dfE1",
                "/dev/dfr0", "/dev/dfr1", "/dev/dfWB", "/dev/dfSK",
                "/dev/dfBT", "/dev/dfLI", "/dev/dfEX", "/dev/dfm0",
                "/dev/dfFC", "/dev/dfFR", "/dev/dfFRC", "/dev/dfFL",
                "/dev/dfROOTED", "/dev/dfKsuRc"};
        for (String marker : markers) {
            if (new File(marker).exists()) return true;
        }
        return false;
    }

    private String selinuxState() {
        String value = readFirstLine("/sys/fs/selinux/enforce");
        if ("0".equals(value)) return "Permissive";
        if ("1".equals(value)) return "Enforcing";
        return "unknown";
    }

    private void emitStage(String stage, String state, String message) {
        AttemptJournal.appendLog(getContext(), "[stage " + stage + "/" + state + "] " + message + "\n");
        JSObject event = new JSObject();
        event.put("stage", stage);
        event.put("state", state);
        event.put("message", message);
        event.put("at", System.currentTimeMillis());
        notifyListeners("rootProgress", event);
    }

    /**
     * The device suspended for 4.095 s in the middle of the hzh4.9 chain (the
     * kernel printed the resume path while the vendor patch was running). A
     * suspend freezes the very processes the chain depends on and hides the
     * transition we are trying to observe, so the CPU is held awake for the
     * duration of the attempt. This changes nothing about the exploit itself.
     */
    /** One immutable battery reading, with the source that produced it. */
    static final class Battery {
        int level = -1;
        String source = "indisponivel";
        boolean charging;
        boolean plugged;
        int rawStatus = -1;
    }

    /**
     * Reads the sticky ACTION_BATTERY_CHANGED broadcast first, because it is the
     * same data the system UI shows and it carries level, scale, status and
     * plug state in one shot. BATTERY_PROPERTY_CAPACITY is only a fallback: it
     * can answer "unknown" and that is exactly how the hzh4.11 gate failed open.
     */
    private Battery battery() {
        Battery out = new Battery();
        try {
            android.content.Intent intent = getContext().registerReceiver(null,
                    new android.content.IntentFilter(android.content.Intent.ACTION_BATTERY_CHANGED));
            if (intent != null) {
                int level = intent.getIntExtra(android.os.BatteryManager.EXTRA_LEVEL, -1);
                int scale = intent.getIntExtra(android.os.BatteryManager.EXTRA_SCALE, -1);
                int status = intent.getIntExtra(android.os.BatteryManager.EXTRA_STATUS, -1);
                int plugged = intent.getIntExtra(android.os.BatteryManager.EXTRA_PLUGGED, 0);
                out.rawStatus = status;
                out.plugged = plugged != 0;
                out.charging = out.plugged
                        || status == android.os.BatteryManager.BATTERY_STATUS_CHARGING
                        || status == android.os.BatteryManager.BATTERY_STATUS_FULL;
                if (level >= 0 && scale > 0) {
                    out.level = Math.round(level * 100f / (float) scale);
                    out.source = "broadcast";
                }
            }
        } catch (Throwable ignored) {
            // A refused sticky read must never abort the attempt.
        }
        if (out.level < 0) {
            try {
                android.os.BatteryManager manager = (android.os.BatteryManager)
                        getContext().getSystemService(Context.BATTERY_SERVICE);
                if (manager != null) {
                    int value = manager.getIntProperty(
                            android.os.BatteryManager.BATTERY_PROPERTY_CAPACITY);
                    if (value >= 0 && value <= 100) {
                        out.level = value;
                        out.source = "property";
                    }
                }
            } catch (Throwable ignored) {
                // Keep "indisponivel".
            }
        }
        return out;
    }

    private void keepCpuAwake(boolean enabled) {
        try {
            if (!enabled) {
                PowerManager.WakeLock lock = cpuWakeLock;
                cpuWakeLock = null;
                if (lock != null && lock.isHeld()) lock.release();
                return;
            }
            if (cpuWakeLock != null && cpuWakeLock.isHeld()) return;
            PowerManager power = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
            if (power == null) return;
            PowerManager.WakeLock lock = power.newWakeLock(
                    PowerManager.PARTIAL_WAKE_LOCK, "galaxyrootexplore:hzh4-chain");
            lock.setReferenceCounted(false);
            lock.acquire(15 * 60 * 1000L);
            cpuWakeLock = lock;
        } catch (Throwable ignored) {
            // A refused wake lock must never abort the attempt.
        }
    }

    private void keepScreenOn(boolean enabled) {
        if (getActivity() == null) return;
        getActivity().runOnUiThread(() -> {
            if (getActivity() == null) return;
            if (enabled) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        });
    }

    private static String readFirstLine(String path) {
        try (BufferedReader reader = new BufferedReader(new FileReader(path))) {
            String value = reader.readLine();
            return value == null ? "" : value.trim();
        } catch (Exception ignored) {
            return "";
        }
    }
}
