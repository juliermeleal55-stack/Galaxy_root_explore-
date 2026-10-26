package br.org.galaxyrootexplore;

import android.content.Context;
import android.content.pm.PackageInfo;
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

import df.root.ExploitRunner;
import df.root.IReporter;
import df.root.RootSession;

/** Foreground-only, explicit-consent controller for the separate E2S test chain. */
@CapacitorPlugin(name = "RootEngine")
public class RootEnginePlugin extends Plugin {
    private static final String MANAGER_PACKAGE = "me.weishu.kernelsu";
    private final ExecutorService rootExecutor = Executors.newSingleThreadExecutor();
    private final ExecutorService exploitExecutor = Executors.newSingleThreadExecutor();
    private volatile boolean running = false;

    private final IReporter reporter = message -> {
        RootLogStore.append(getContext(), message);
        JSObject event = new JSObject();
        event.put("message", message);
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
        JSObject result = new JSObject();
        result.put("log", RootLogStore.savedLog(getContext()));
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
        RootTarget.Evaluation evaluation = evaluation();
        if (!evaluation.isTargetSupported()) {
            call.reject(String.join(" ", evaluation.getReasons()));
            return;
        }
        if (!isCompatibleManagerInstalled()) {
            call.reject("Instale o KernelSU Manager Samsung compatível, versionCode 32687, antes de iniciar.");
            return;
        }
        if (new File("/dev/df").exists()) {
            call.reject("A tentativa deste boot já foi consumida sem uma sessão ativa. Reinicie para limpar o estado antes de tentar novamente.");
            return;
        }
        if (!RootSession.foreground) {
            call.reject("Mantenha o app em primeiro plano durante toda a cadeia.");
            return;
        }

        RootSession.rootUidConfirmed = false;
        RootSession.kernelSuConfirmed = false;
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
        Context context = getContext();
        RootLogStore.start(context);
        try {
            emitStage("preflight", "active", "Alvo SM-S926B/EZIF confirmado; iniciando com a tela aberta.");
            emitStage("exploit", "active", "Executando DirtyFrag e verificando o daemon.");
            exploit = exploitExecutor.submit(() -> ExploitRunner.run(context, reporter, false, false));
            nativeStarted = true;

            long deadline = System.currentTimeMillis() + 180_000L;
            boolean daemonReady = false;
            while (System.currentTimeMillis() < deadline) {
                daemonReady = new File("/dev/dfr0").exists() && new File("/dev/dfm0").exists();
                if (daemonReady) break;
                if (exploit.isDone()) {
                    int rc = exploit.get();
                    throw new IllegalStateException("DirtyFrag terminou antes do daemon ficar pronto (rc=" + rc + ").");
                }
                if (!RootSession.foreground) {
                    throw new IllegalStateException("App saiu do primeiro plano; a ativação do KernelSU foi bloqueada.");
                }
                Thread.sleep(250L);
            }
            if (!daemonReady) throw new IllegalStateException("Tempo esgotado aguardando o daemon root.");

            ExploitRunner.probeSud(reporter);
            if (!new File("/dev/dfROOTED").exists()) {
                throw new IllegalStateException("O daemon respondeu, mas uid=0 não foi confirmado.");
            }
            if (!ExploitRunner.confirmRootUid(reporter)) {
                throw new IllegalStateException("A consulta real id -u não retornou exatamente 0.");
            }
            RootSession.rootUidConfirmed = true;
            emitStage("root", "active", "Root temporário confirmado por id -u = 0; validando KernelSU.");

            if (!RootSession.foreground) {
                throw new IllegalStateException("Ativação interrompida: a janela precisa permanecer aberta.");
            }
            emitStage("kernelsu", "active", "Executando ksud síncrono android14-6.1, install e estágios.");
            ExploitRunner.loadKsu(context, reporter);
            if (!ExploitRunner.confirmRootUid(reporter)) {
                throw new IllegalStateException("Root real não foi confirmado após o carregador KernelSU.");
            }
            RootSession.rootUidConfirmed = true;
            RootSession.kernelSuConfirmed = true;

            emitStage("complete", "active", "Root temporário + KernelSU confirmados até o reboot; validação física ainda necessária.");
        } catch (Throwable error) {
            RootSession.rootUidConfirmed = false;
            RootSession.kernelSuConfirmed = false;
            reporter.report("\nFALHA: " + error.getMessage() + "\n");
            emitStage("failed", "error", error.getMessage() == null ? "Falha na cadeia." : error.getMessage());
        } finally {
            if (nativeStarted) {
                try { ExploitRunner.closeWindow(); } catch (Throwable ignored) {}
            }
            if (exploit != null && !exploit.isDone()) {
                reporter.report("Aguardando a restauração nativa antes de liberar uma nova tentativa.\n");
                try { exploit.get(310, TimeUnit.SECONDS); } catch (Exception ignored) {}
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
        result.put("managerDetected", isManagerDetected());
        result.put("managerInstalled", manager);
        result.put("managerVersion", managerVersion());
        result.put("requiredManagerVersion", RootTarget.MANAGER_VERSION);
        result.put("rooted", isRooted());
        result.put("kernelSuLoaded", isKernelSuLoaded());
        result.put("selinux", selinuxState());
        result.put("running", running);
        result.put("attemptConsumed", new File("/dev/df").exists());
        JSArray reasons = new JSArray();
        for (String reason : evaluation.getReasons()) reasons.put(reason);
        if (evaluation.isTargetSupported() && !manager) reasons.put("KernelSU Manager Samsung 32687 compatível não detectado.");
        result.put("reasons", reasons);
        return result;
    }

    private boolean isRooted() {
        /* Markers are useful for progress, never sufficient for a success UI. */
        return RootSession.rootUidConfirmed
                && new File("/dev/dfROOTED").exists() && new File("/dev/dfm0").exists();
    }

    private boolean isKernelSuLoaded() {
        /* Do not infer KernelSU success from /proc/modules: it may be hidden,
         * stale or belong to an incompatible already-loaded module. This flag
         * is set only after debug-info/rc evidence and a fresh id -u = 0. */
        return RootSession.kernelSuConfirmed;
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
        RootLogStore.append(getContext(), "[stage " + stage + "/" + state + "] " + message + "\n");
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
