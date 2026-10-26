#!/usr/bin/env python3
"""Verify provenance and the reviewed experimental HZH4 integration."""
from __future__ import annotations

import hashlib
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
UPSTREAM = ROOT / "third_party" / "dfroot-s21"
EXPECTED_COMMIT = "5770730529430497d964dba91591df279e994c81"
EXPECTED_SHA256 = {
    "third_party/dfroot-s21/app/src/main/jni/ko/dirtyfrag-android15-5.4.ko": "3f147c583e18cf34f01b6abf0bb197f817ab143ac27c7f2351124d503950e592",
    "third_party/dfroot-s21/app/src/main/assets/kko": "46782efadf428a7a667b94da37c15a17b81ab5809add8af1ba1d8b3fa260826b",
    "android/app/src/main/assets/ksud": "809db16fb040e4c68db45fe596260dbaebfc1b64eccf377861edfaf8799cad9e",
    "android/app/src/main/assets/sud": "3b6b33fbb68160b931032cbb33b1abc31e4754c1f118eadcbe019ffe0e868270",
    "android/app/src/main/assets/busybox": "c629fce4b0dd3ba9775f851d0941e74582115f423258d3a79800f2bd11d30f5c",
    "android/app/src/main/jni/ko/dirtyfrag-android16-5.4.ko": "1394aa2cb914e4390fc21ebb76199a5bf60861f6464c52868297a2a294aaf4bd",
    "android/app/src/main/assets/kko": "3fdc5c2d9e3e06ea0911d4452e9741d63f9883cb2dd4dbf731e9563b86fec4ae",
}
TARGET_RELEASE = b"5.4.242-32179049-abG990EXXSOHZH4"


def fail(message: str) -> None:
    raise SystemExit(f"engine verification failed: {message}")


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def main() -> None:
    if not UPSTREAM.is_dir():
        fail("third_party/dfroot-s21 submodule is missing")
    commit = subprocess.check_output(
        ["git", "-C", str(UPSTREAM), "rev-parse", "HEAD"], text=True
    ).strip()
    if commit != EXPECTED_COMMIT:
        fail(f"expected upstream {EXPECTED_COMMIT}, found {commit}")

    for relative, expected in EXPECTED_SHA256.items():
        path = ROOT / relative
        if not path.is_file():
            fail(f"missing {relative}")
        actual = sha256(path)
        if actual != expected:
            fail(f"SHA-256 mismatch for {relative}: {actual}")

    derivation = subprocess.check_output(
        [sys.executable, str(ROOT / "scripts/build_hzh4_port.py"), "--check"],
        text=True,
    )
    print(derivation, end="")

    upstream_assets = UPSTREAM / "app" / "src" / "main" / "assets"
    local_assets = ROOT / "android" / "app" / "src" / "main" / "assets"
    for source in upstream_assets.iterdir():
        if not source.is_file():
            continue
        local = local_assets / source.name
        if not local.is_file():
            fail(f"missing packaged asset {source.name}")
        if source.name == "deploy.sh":
            text = local.read_text(encoding="utf-8")
            if "S=${0%/*}" not in text or "/data/user_de/0/df.root" in text:
                fail("deploy.sh must derive its app-private directory from $0")
        elif source.name == "kko":
            if TARGET_RELEASE not in local.read_bytes():
                fail("packaged kko does not carry the exact HZH4 vermagic")
        elif local.read_bytes() != source.read_bytes():
            fail(f"unreviewed binary/script drift in {source.name}")

    upstream_jni = UPSTREAM / "app" / "src" / "main" / "jni"
    local_jni = ROOT / "android" / "app" / "src" / "main" / "jni"
    adapted = {"exp.c", "CMakeLists.txt", "splicehelper", "libcxx.S"}
    for source in upstream_jni.rglob("*"):
        if not source.is_file() or source.name in adapted:
            continue
        relative = source.relative_to(upstream_jni)
        local = local_jni / relative
        if not local.is_file() or local.read_bytes() != source.read_bytes():
            fail(f"unreviewed native source drift in {relative}")

    shell = (local_jni / "libcxx.S").read_text(encoding="utf-8")
    for required in ('mk_entry:\n    .asciz "/dev/dfP0"',
                     'mk_clone_fail:\n    .asciz "/dev/dfC1"',
                     'mk_grandclone_fail:\n    .asciz "/dev/dfC2"',
                     'mk_grandchild:\n    .asciz "/dev/dfG0"',
                     'mk_exec:\n    .asciz "/dev/dfX0"', 'mk_exec_fail:\n    .asciz "/dev/dfE1"',
                     'mk_socket_fail:\n    .asciz "/dev/dfSK"',
                     'mk_bind_fail:\n    .asciz "/dev/dfBT"',
                     'mk_listen_fail:\n    .asciz "/dev/dfLI"',
                     "/vendor/bin/insmod", "u:r:vendor_modprobe:s0", "attr_exec:",
                     "CLONE_CHILD_SETTID | CLONE_CHILD_CLEARTID | SIGCHLD",
                     "start_server:", "grandchild:", "SYS_socket", "SYS_bind", "SYS_listen",
                     ".org 1284, 0", ".org 1328, 0",
                     "libcxx_first_inst_copy:\n    stp     x29, x30, [sp, #-32]!\n    b       end\nend:",
                     ".word libcxx_end - libcxx_data"):
        if required not in shell:
            fail(f"reviewed V11 trusted-loader/inline shellcode invariant is missing: {required}")
    if shell.count("SYS_clone") != 3 or shell.count("SYS_execve") != 2:
        fail("V11 must contain full clone, loader clone, shell vfork and two reviewed execve sites")
    for forbidden in ("sud_path", "SYS_finit_module", "SYS_init_module",
                      "/data/user_de/0/", "mk_rooted", "mk_probe"):
        if forbidden in shell:
            fail(f"unreviewed loader, hardcoded app path, or no-exec root probe remains in V11: {forbidden}")
    entry = shell.index("adr     x1, mk_entry")
    uid_gate = shell.index("mov     x8, SYS_getuid")
    mutex = shell.index("adr     x1, mutex_file")
    if not entry < uid_gate < mutex:
        fail("dfP0 must be emitted before the uid/tid gate and mutex")
    if "add     sp, sp, 16\n    adr     x1, mk_clone_fail" not in shell:
        fail("clone failure must restore the ctid stack frame before publishing dfC1")
    if "blt     sv_close" not in shell or "cmp     w0, #1" not in shell:
        fail("empty inline probe must close without creating dfROOTED")
    if shell.index("adr     x1, mk_m0") < shell.index("mov     x8, #SYS_listen"):
        fail("dfm0 must be emitted only after the inline listen syscall")

    native = (local_jni / "exp.c").read_text(encoding="utf-8")
    if "dirtyfrag_ko_16_5_4_start" not in native or "{16, 5, 4, dirtyfrag_ko_16_5_4_start" not in native:
        fail("native Android 16 / 5.4 HZH4 selection is missing")
    if "Never reuse a same-kernel image from another Android release" not in native:
        fail("native same-kernel Android fallback guard is missing")
    for required in ("kHzH4KoTargetBytes = 106120", "read_vendor_content(kHzH4KoTargetBytes - 16",
                     "patch #2 verification failed", "verified = 1",
                     "prepare_hook", "arm_hook", "trampoline remains disarmed",
                     "@phase native_libcxx_prepared", "@phase native_settle_pages",
                     "@phase native_arm_hook", "@phase native_hook_armed",
                     "native_payload_entered", "native_hook_mutex", "native_hook_fired",
                     "native_clone_failed", "native_grandclone_failed", "native_df_self_grandchild",
                     "native_df_self_exec", "native_df_self_exec_failed", "native_df_self_loaded",
                     "native_df_self_writeback", "native_socket_failed", "native_bind_failed",
                     "native_listen_failed", "native_daemon_ready", '"/dev/dfP0"', '"/dev/dfC1"',
                     '"/dev/dfC2"', '"/dev/dfG0"', '"/dev/dfX0"', '"/dev/dfE1"',
                     '"/dev/dfr0"', '"/dev/dfr1"', '"/dev/dfWB"', '"/dev/dfSK"',
                     '"/dev/dfBT"', '"/dev/dfLI"', '"/dev/dfm0"',
                     'REPORTLN("@phase %s", markers[j].phase)', "***INLINE ROOT SERVICE***",
                     "markers[j].phase_rank > durable_rank", "elapsed < 250 ? 1 : 10",
                     "pre-arm markers:", "@phase native_dfself_broker_trigger", "@phase native_cleanup",
                     "/vendor/bin/insmod -> vendor_modprobe", "window_abort_requested"):
        if required not in native:
            fail(f"native HZH4 vendor/readback guard is missing: {required}")
    ordered = ("native_settle_pages", "native_arm_hook", "native_hook_armed", "native_dfself_broker_trigger")
    positions = [native.index(f'REPORTLN("@phase {phase}")') for phase in ordered]
    if positions != sorted(positions):
        fail("disarmed settle, hook arm and explicit trigger are out of order")
    if "usleep(" in native[positions[1]:positions[-1]]:
        fail("the live-hook window must not contain the old settling sleep")
    if "window_abort_requested(reporter)" not in native[positions[0]:positions[1]]:
        fail("foreground cancellation must be checked between settling and hook arming")
    if "window_abort_requested(reporter)" not in native[positions[2]:positions[-1]]:
        fail("foreground cancellation must be checked before the explicit trigger")
    patch_call = native.index("if (patch_ko(reporter)) goto done;")
    loader_log = native.index('REPORTLN("@phase native_dfself_loader")')
    prepare_call = native.index('prepare_hook("/system/lib64/libc++.so"')
    if not patch_call < loader_log < prepare_call:
        fail("the verified vendor path must remain in place for the trusted df_self loader")
    for forbidden in ("jstring sudPath", "sud_launcher", "native_fullclone_exec_trigger",
                      "native_sud_started", "native_sud_exec_failed"):
        if forbidden in native:
            fail(f"obsolete app-private sud route remains in V11 native code: {forbidden}")
    if native.count("window_abort_requested(reporter)") < 5:
        fail("native foreground cancellation guards are incomplete")
    poll_start = native.index("for (int elapsed = 0; elapsed < 30000;)")
    marker_loop = native.index("for (size_t j", poll_start)
    if "usleep(" in native[poll_start:marker_loop]:
        fail("marker polling must run once before any sleep")
    if '"/dev/dfgE"' in native or '"/dev/dfL0"' in native:
        fail("stale markers not emitted by this shellcode must stay removed")
    if "saw_dfr0" in native or "saw_dfwb" in native or "if (saw_dfm0)" not in native:
        fail("partial native success must depend on the daemon, never on df_self markers")
    if "***PARTIAL ROOT***" in native:
        fail("dfm0 is only a daemon marker; Java must prove uid=0 before any root message")

    runner = (ROOT / "android/app/src/main/java/df/root/ExploitRunner.java").read_text(encoding="utf-8")
    if "/data/user_de/0/df.root" in runner or "MainActivity.foreground" in runner:
        fail("runner contains a hardcoded package path or wrong foreground guard")
    if "RootSession.foreground" not in runner or "ctx.getPackageName()" not in runner:
        fail("runner integration guards are missing")
    if "VendorTarget.inventoryBackedSize" not in runner or "VendorTarget.HZH4_PATH" not in runner:
        fail("inventory-backed vendor target selection is missing")
    if '"java_kernelsu_insmod"' not in runner or '"java_kernelsu_mounts"' not in runner:
        fail("KernelSU persistent phase checkpoints are missing")
    if ("nativeRunAll(gatedReporter" not in runner or "triggerGate.shouldStart" not in runner
            or runner.count("traffic.start()") != 1):
        fail("native checkpoint must be the only property-traffic gate")
    if "nativeRunAll(gatedReporter, koTarget, encapPort" not in runner or "sudShellExact" not in runner:
        fail("trusted-loader native signature or exact identity-command transport is missing")
    run_method = runner[runner.index("public static int run("):runner.index("public static void checkpoint(")]
    if "stageAsset(" in run_method or "sudBinary" in run_method:
        fail("V11 root chain must not stage or execute an app-private sud/KernelSU payload")
    if "/data/user_de/0/br.org.galaxyrootexplore" in runner:
        fail("hardcoded package paths are not allowed")
    if native.index('REPORTLN("* triggering trusted df_self + inline root service; no sud exec...")') > native.index('REPORTLN("@phase native_dfself_broker_trigger")'):
        fail("trigger log must be durable before the checkpoint releases property traffic")
    trigger_gate = (ROOT / "android/app/src/main/java/df/root/TriggerGate.java").read_text(encoding="utf-8")
    if '"@phase native_dfself_broker_trigger"' not in trigger_gate or "consumed = true" not in trigger_gate:
        fail("one-shot exact native trigger gate is missing")
    vendor_target = (ROOT / "android/app/src/main/java/df/root/VendorTarget.java").read_text(encoding="utf-8")
    for required in ("/vendor/lib64/libstagefright_flacdec.so", "106_120L", "10_448L"):
        if required not in vendor_target:
            fail(f"exact HZH4 vendor metadata is missing: {required}")

    target = (ROOT / "android/app/src/main/java/br/org/galaxyrootexplore/RootTarget.java").read_text(encoding="utf-8")
    for required in ("G990EXXSOHZH4", "5.4.242-32179049-abG990EXXSOHZH4", '!"36".equals(clean(sdk))'):
        if required not in target:
            fail(f"native HZH4 preflight is missing: {required}")

    plugin = (ROOT / "android/app/src/main/java/br/org/galaxyrootexplore/RootEnginePlugin.java").read_text(encoding="utf-8")
    if plugin.count("KernelInfo.release()") < 2:
        fail("status and preflight must share the robust kernel release reader")
    if "getSavedLog" not in plugin or "interruptedPhase" not in plugin:
        fail("saved-log restoration or interrupted-phase status is missing")
    run_chain = plugin[plugin.index("private void runChain()"):plugin.index("private RootTarget.Evaluation")]
    for required in ('daemonReady = new File("/dev/dfm0").exists();',
                     'socketReady = new File("/dev/.sud").exists();',
                     'new File("/dev/dfSK").exists()', 'new File("/dev/dfBT").exists()',
                     'new File("/dev/dfLI").exists()',
                     "ExploitRunner.sudShellExact(reporter, ROOT_IDENTITY_COMMAND, 30)",
                     "java_partial_root", "java_partial_complete",
                     "Root parcial uid=0 confirmado por id"):
        if required not in run_chain:
            fail(f"V11 uid=0 controller route is missing: {required}")
    if ("loadKsu" in run_chain or "probeSud" in run_chain or "startShizuku" in run_chain
            or 'new File("/dev/dfr0").exists()' in run_chain):
        fail("V11 root-only route must not use old probe, Shizuku, KernelSU, or a separate df_self wait")
    start_method = plugin[plugin.index("public void start("):plugin.index("private void runChain()")]
    if "isCompatibleManagerInstalled()" in start_method or 'result.put("supported", evaluation.isTargetSupported());' not in plugin:
        fail("unused KernelSU Manager must not block the exact-target partial route")
    partial_order = [run_chain.index('ExploitRunner.checkpoint(reporter, "java_root_identity")'),
                     run_chain.index("ExploitRunner.sudShellExact(reporter, ROOT_IDENTITY_COMMAND, 30)"),
                     run_chain.index('if (!identityCompleted || !new File("/dev/dfROOTED").exists())'),
                     run_chain.index('ExploitRunner.checkpoint(reporter, "java_partial_root")'),
                     run_chain.index('ExploitRunner.checkpoint(reporter, "java_partial_complete")')]
    if partial_order != sorted(partial_order):
        fail("root-only completion must follow the id command and dfROOTED")
    for required in ('result.put("partialRoot", partialRoot)',
                     'result.put("shizukuInstalled", isShizukuInstalled())',
                     'return new File("/dev/dfROOTED").exists() && new File("/dev/dfm0").exists();',
                     'moe.shizuku.privileged.api',
                     'sh /sdcard/Android/data/moe.shizuku.privileged.api/start.sh'):
        if required not in plugin:
            fail(f"partial/Shizuku status integration is missing: {required}")
    if plugin.count("isAttemptConsumed()") < 3:
        fail("start and status must share the persistent one-attempt marker guard")
    for marker in ("/dev/dfP0", "/dev/dfH", "/dev/dfC1", "/dev/dfC2",
                   "/dev/dfG0", "/dev/dfX0", "/dev/dfE1", "/dev/dfr0",
                   "/dev/dfr1", "/dev/dfWB", "/dev/dfSK", "/dev/dfBT", "/dev/dfLI"):
        if marker not in plugin[plugin.index("private boolean isAttemptConsumed()"):plugin.index("private boolean isShizukuInstalled()")]:
            fail(f"one-attempt guard does not include {marker}")
    identity_command = 'id >/dev/dfOUT 2>&1 && [ "$(id -u)" = 0 ] && echo R>/dev/dfROOTED;echo D>/dev/dfD'
    java_identity = identity_command.replace('"', '\\"')
    if java_identity not in plugin or len(identity_command.encode("utf-8")) > 95:
        fail("V11 exact id/dfROOTED command is missing or exceeds the conservative 96-byte command budget")
    shizuku_command = "sh /sdcard/Android/data/moe.shizuku.privileged.api/start.sh"
    shell_suffix = " > /dev/dfOUT 2>&1;echo D>/dev/dfD"
    if len((shizuku_command + shell_suffix).encode("utf-8")) > 95:
        fail("Shizuku start command no longer fits the conservative 96-byte command budget")
    journal = (ROOT / "android/app/src/main/java/df/root/AttemptJournal.java").read_text(encoding="utf-8")
    for required in ("hzh4-attempt.log", "appendLog", "getFD().sync()",
                     "interruptedBy", "createDeviceProtectedStorageContext"):
        if required not in journal:
            fail(f"persistent crash journal guard is missing: {required}")
    kernel_info = (ROOT / "android/app/src/main/java/br/org/galaxyrootexplore/KernelInfo.java").read_text(encoding="utf-8")
    for required in ('System.getProperty("os.version")', '/proc/sys/kernel/osrelease', '/system/bin/uname'):
        if required not in kernel_info:
            fail(f"kernel release fallback is missing: {required}")

    activity = (ROOT / "android/app/src/main/java/br/org/galaxyrootexplore/MainActivity.java").read_text(encoding="utf-8")
    bridge_init = activity.find("super.onCreate(savedInstanceState);")
    if bridge_init < 0:
        fail("MainActivity bridge initialization is missing")
    for plugin in ("DeviceInfoPlugin", "RootEnginePlugin"):
        registration = activity.find(f"registerPlugin({plugin}.class);")
        if registration < 0 or registration > bridge_init:
            fail(f"{plugin} must be registered before super.onCreate")

    manifest = (ROOT / "android/app/src/main/AndroidManifest.xml").read_text(encoding="utf-8")
    if 'android:name="me.weishu.kernelsu"' not in manifest:
        fail("KernelSU package visibility declaration is missing")
    if 'android:name="moe.shizuku.privileged.api"' not in manifest:
        fail("Shizuku package visibility declaration is missing")
    for forbidden in ("RECEIVE_BOOT_COMPLETED", "BootReceiver", "USE_FULL_SCREEN_INTENT"):
        if forbidden in manifest:
            fail(f"background/autoboot capability is not allowed: {forbidden}")

    print(f"S21 FE HZH4 engine verified: upstream {commit[:12]}, reviewed vermagic-only derivation")
    print("Native source/assets match upstream except declared Android 16, package and V11 trusted-loader/inline-service adaptations.")
    print("No autoboot receiver or hidden root entry point detected.")


if __name__ == "__main__":
    try:
        main()
    except (OSError, subprocess.SubprocessError) as error:
        fail(str(error))
