package br.org.galaxyrootexplore;

import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.os.Build;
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
import df.root.ExploitRunner;
import df.root.IReporter;
import df.root.RootSession;

/**
 * Foreground-only, explicit-consent controller for the integrated DirtyFrag
 * chain. The native preflight is repeated here and cannot be relaxed by JS.
 */
@CapacitorPlugin(name = "RootEngine")
public class RootEnginePlugin extends Plugin {
    private static final String MANAGER_PACKAGE = "me.weishu.kernelsu";
    private static final String SHIZUKU_PACKAGE = "moe.shizuku.privileged.api";
    private static final String SHIZUKU_START =
            "sh /sdcard/Android/data/moe.shizuku.privileged.api/start.sh";
    private static final String ROOT_IDENTITY_COMMAND =
            "id >/dev/dfOUT 2>&1 && [ \"$(id -u)\" = 0 ] && echo R>/dev/dfROOTED;echo D>/dev/dfD";
    private final ExecutorService rootExecutor = Executors.newSingleThreadExecutor();
    private final ExecutorService exploitExecutor = Executors.newSingleThreadExecutor();
    private volatile boolean running = false;

    private final IReporter reporter = message -> {
        AttemptJournal.appendLog(getContext(), message);
        boolean checkpoint = AttemptJournal.nativeCheckpoint(getContext(), message);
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
        if (isAttemptConsumed()) {
            call.reject("A tentativa deste boot já foi consumida sem uma sessão ativa. Reinicie para limpar o estado antes de tentar novamente.");
            return;
        }
        if (!RootSession.foreground) {
            call.reject("Mantenha o app em primeiro plano durante toda a cadeia.");
            return;
        }

        running = true;
        keepScreenOn(true);
        rootExecutor.execute(this::runChain);
        JSObject result = new JSObject();
        result.put("started", true);
        call.resolve(result);
    }

    private void runChain() {
        Future<Integer> exploit = null;
        boolean nativeStarted = false;
        boolean chainCompleted = false;
        Context context = getContext();
        AttemptJournal.start(context);
        try {
            emitStage("preflight", "active", "Alvo HZH4 confirmado; iniciando com a tela aberta.");
            emitStage("exploit", "active", "Executando DirtyFrag e verificando o daemon.");
            exploit = exploitExecutor.submit(() -> ExploitRunner.run(context, reporter, false, false));
            nativeStarted = true;

            long deadline = System.currentTimeMillis() + 180_000L;
            boolean daemonReady = false;
            while (System.currentTimeMillis() < deadline) {
                // V11: dfm0 is emitted by the inline worker only after
                // bind + listen. It still never proves uid=0 by itself.
                daemonReady = new File("/dev/dfm0").exists();
                if (daemonReady) break;
                if (exploit.isDone()) {
                    int rc = exploit.get();
                    throw new IllegalStateException("DirtyFrag terminou antes do serviço root inline ficar pronto (rc=" + rc + ").");
                }
                if (!RootSession.foreground) {
                    throw new IllegalStateException("App saiu do primeiro plano; a tentativa de root parcial foi bloqueada.");
                }
                Thread.sleep(250L);
            }
            if (!daemonReady) throw new IllegalStateException("Tempo esgotado aguardando o serviço root inline.");

            ExploitRunner.checkpoint(reporter, "java_daemon_socket");
            deadline = System.currentTimeMillis() + 60_000L;
            boolean socketReady = false;
            while (System.currentTimeMillis() < deadline) {
                socketReady = new File("/dev/.sud").exists();
                if (socketReady) break;
                if (new File("/dev/dfSK").exists()) {
                    throw new IllegalStateException("O worker não conseguiu criar o socket root (dfSK).");
                }
                if (new File("/dev/dfBT").exists()) {
                    throw new IllegalStateException("O worker não conseguiu fazer bind em /dev/.sud (dfBT).");
                }
                if (new File("/dev/dfLI").exists()) {
                    throw new IllegalStateException("O worker não conseguiu escutar em /dev/.sud (dfLI).");
                }
                if (exploit.isDone()) {
                    int rc = exploit.get();
                    throw new IllegalStateException("A janela nativa fechou antes do socket root inline (rc=" + rc + ").");
                }
                if (!RootSession.foreground) {
                    throw new IllegalStateException("App saiu do primeiro plano enquanto o socket root inline era aguardado.");
                }
                Thread.sleep(100L);
            }
            if (!socketReady) throw new IllegalStateException("O serviço inline iniciou, mas /dev/.sud não apareceu.");

            ExploitRunner.checkpoint(reporter, "java_root_identity");
            boolean identityCompleted = ExploitRunner.sudShellExact(reporter, ROOT_IDENTITY_COMMAND, 30);
            if (!identityCompleted || !new File("/dev/dfROOTED").exists()) {
                throw new IllegalStateException("O shell respondeu sem confirmar uid=0 e dfROOTED; root parcial não será declarado.");
            }
            ExploitRunner.checkpoint(reporter, "java_partial_root");
            emitStage("root", "active", "Root parcial uid=0 confirmado por id; serviço inline, sem KernelSU.");

            if (!RootSession.foreground) {
                throw new IllegalStateException("Ativação interrompida: a janela precisa permanecer aberta.");
            }
            ExploitRunner.checkpoint(reporter, "java_partial_complete");
            emitStage("complete", "active", "Root parcial temporário até o reboot; serviço inline, sem Shizuku ou KernelSU.");
            chainCompleted = true;
        } catch (Throwable error) {
            reporter.report("\nFALHA: " + error.getMessage() + "\n");
            emitStage("failed", "error", error.getMessage() == null ? "Falha na cadeia." : error.getMessage());
            AttemptJournal.Snapshot last = AttemptJournal.savedAttempt(context);
            AttemptJournal.finish(context, "failed", last == null ? "java_failed" : last.phase);
        } finally {
            if (nativeStarted) {
                try { ExploitRunner.closeWindow(); } catch (Throwable ignored) {}
            }
            boolean cleanupConfirmed = false;
            if (exploit != null) {
                try {
                    if (!exploit.isDone()) {
                        reporter.report("Aguardando a restauração nativa antes de liberar uma nova tentativa.\n");
                    }
                    exploit.get(310, TimeUnit.SECONDS);
                    cleanupConfirmed = true;
                } catch (Exception ignored) {}
            }
            if (chainCompleted) {
                AttemptJournal.finish(context, cleanupConfirmed ? "complete" : "failed",
                        cleanupConfirmed ? "java_partial_complete" : "native_cleanup");
            }
            running = false;
            keepScreenOn(false);
            notifyListeners("rootStatus", status());
        }
    }

    private RootTarget.Evaluation evaluation() {
        String abi = Build.SUPPORTED_ABIS.length > 0 ? Build.SUPPORTED_ABIS[0] : "";
        return RootTarget.evaluate(Build.MODEL, Build.DEVICE, Build.VERSION.INCREMENTAL,
                KernelInfo.release(), Build.VERSION.RELEASE,
                String.valueOf(Build.VERSION.SDK_INT), abi);
    }

    private JSObject status() {
        RootTarget.Evaluation evaluation = evaluation();
        boolean manager = isCompatibleManagerInstalled();
        JSObject result = new JSObject();
        result.put("supported", evaluation.isTargetSupported());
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
        result.put("managerDetected", isManagerDetected());
        result.put("managerInstalled", manager);
        result.put("managerVersion", managerVersion());
        result.put("requiredManagerVersion", RootTarget.MANAGER_VERSION);
        boolean partialRoot = isRooted();
        result.put("rooted", partialRoot);
        result.put("partialRoot", partialRoot);
        result.put("rootLevel", partialRoot ? "partial" : "none");
        result.put("kernelSuLoaded", isKernelSuLoaded());
        result.put("shizukuInstalled", isShizukuInstalled());
        result.put("selinux", selinuxState());
        result.put("running", running);
        result.put("attemptConsumed", isAttemptConsumed());
        AttemptJournal.Snapshot interrupted = AttemptJournal.interruptedAttempt(getContext());
        if (interrupted != null) {
            result.put("interruptedPhase", interrupted.phase);
            result.put("interruptedAt", interrupted.updatedAt);
        }
        JSArray reasons = new JSArray();
        for (String reason : evaluation.getReasons()) reasons.put(reason);
        result.put("reasons", reasons);
        return result;
    }

    private boolean isRooted() {
        return new File("/dev/dfROOTED").exists() && new File("/dev/dfm0").exists();
    }

    private boolean isAttemptConsumed() {
        String[] markers = {"/dev/dfP0", "/dev/df", "/dev/dfH", "/dev/dfC1",
                "/dev/dfC2", "/dev/dfG0", "/dev/dfX0", "/dev/dfE1",
                "/dev/dfr0", "/dev/dfr1", "/dev/dfWB", "/dev/dfSK",
                "/dev/dfBT", "/dev/dfLI", "/dev/dfm0", "/dev/dfROOTED"};
        for (String marker : markers) {
            if (new File(marker).exists()) return true;
        }
        return false;
    }

    private boolean isShizukuInstalled() {
        try {
            getContext().getPackageManager().getPackageInfo(SHIZUKU_PACKAGE, 0);
            return true;
        } catch (Exception error) {
            return false;
        }
    }

    private void startShizuku() {
        if (!isShizukuInstalled()) {
            reporter.report("Shizuku não instalado; root parcial não depende dele.\n");
            return;
        }
        ExploitRunner.checkpoint(reporter, "java_shizuku_start");
        reporter.report("Shizuku detectado; executando o start.sh oficial como uid=0.\n");
        boolean returned = ExploitRunner.sudShell(reporter, SHIZUKU_START, 30);
        reporter.report(returned
                ? "Shizuku start.sh retornou; serviço NÃO confirmado automaticamente. Verifique o app Shizuku.\n"
                : "Shizuku start.sh não concluiu; serviço não confirmado. Root parcial permanece separado.\n");
    }

    private boolean isKernelSuLoaded() {
        try (BufferedReader reader = new BufferedReader(new FileReader("/proc/modules"))) {
            String line;
            while ((line = reader.readLine()) != null) {
                if (line.startsWith("kernelsu ")) return true;
            }
        } catch (Exception ignored) {}
        return false;
    }

    private String selinuxState() {
        String value = readFirstLine("/sys/fs/selinux/enforce");
        if ("0".equals(value)) return "Permissive";
        if ("1".equals(value)) return "Enforcing";
        return "unknown";
    }

    private boolean isManagerDetected() {
        try {
            getContext().getPackageManager().getPackageInfo(MANAGER_PACKAGE, 0);
            return true;
        } catch (Exception error) {
            return false;
        }
    }

    private boolean isCompatibleManagerInstalled() {
        return managerVersion() == RootTarget.MANAGER_VERSION;
    }

    private long managerVersion() {
        try {
            PackageInfo info = getContext().getPackageManager().getPackageInfo(MANAGER_PACKAGE, 0);
            return Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode;
        } catch (Exception error) {
            return -1L;
        }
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
