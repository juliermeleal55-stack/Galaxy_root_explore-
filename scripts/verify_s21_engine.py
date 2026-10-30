#!/usr/bin/env python3
"""Static invariants for the experimental SM-G990E HZH4 V12 chain.

This checks source/provenance and ordering only. It does not claim physical
compatibility, exploit success, daemon availability, uid=0, or KernelSU on a
device. The binary constant offsets below are ELF file offsets in one pinned
artifact, never runtime/device addresses.
"""
from __future__ import annotations

import hashlib
import json
from pathlib import Path
import re
import struct
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
JNI = ROOT / "android/app/src/main/jni"
JAVA = ROOT / "android/app/src/main/java"
ASSETS = ROOT / "android/app/src/main/assets"
UPSTREAM = ROOT / "third_party/dfroot-s21"
EXPECTED_COMMIT = "5770730529430497d964dba91591df279e994c81"
EXPECTED_KO_SHA256 = "1394aa2cb914e4390fc21ebb76199a5bf60861f6464c52868297a2a294aaf4bd"
EXPECTED_KKO_SHA256 = "3fdc5c2d9e3e06ea0911d4452e9741d63f9883cb2dd4dbf731e9563b86fec4ae"
TARGET_RELEASE = b"5.4.242-32179049-abG990EXXSOHZH4"
EXPECTED_SUPPORT_SHA256 = {
    "ksud": "809db16fb040e4c68db45fe596260dbaebfc1b64eccf377861edfaf8799cad9e",
    "su": "9ce7af4952ed00799cfcd1e0640bceb20043a32361ca2218ff3583c1e3e28e97",
    "ksudrain": "e92348c0c942be17609fd7505c312e8b6e511b49a19a3632320e2f283cd1e419",
    "ksuev": "63d076103504f3e43bf920ad028edccd1d1278a39c8df068985f5bf00e15c1a2",
    "busybox": "c629fce4b0dd3ba9775f851d0941e74582115f423258d3a79800f2bd11d30f5c",
    "mrun.sh": "7d8001f0c60ffb503df5d78f9ad651d6a942ae3ae6d0af2b97c7cb9464194b92",
    "ksudshim.sh": "8c96861009348ca0306b460e1775ac6fbb0ea235dfee87f560a3e5cc796d9eb7",
}


def fail(message: str) -> None:
    raise SystemExit(f"HZH4 V12 verification failed: {message}")


def text(path: Path) -> str:
    if not path.is_file():
        fail(f"missing {path.relative_to(ROOT)}")
    return path.read_text(encoding="utf-8")


def require(source: str, needles: tuple[str, ...] | list[str], label: str) -> None:
    for needle in needles:
        if needle not in source:
            fail(f"{label}: missing {needle!r}")


def forbid(source: str, needles: tuple[str, ...] | list[str], label: str) -> None:
    for needle in needles:
        if needle in source:
            fail(f"{label}: forbidden {needle!r}")


def ordered(source: str, needles: tuple[str, ...] | list[str], label: str) -> None:
    positions = [source.find(needle) for needle in needles]
    if any(position < 0 for position in positions):
        fail(f"{label}: ordering item is absent")
    if positions != sorted(positions):
        fail(f"{label}: unsafe ordering {needles!r}")


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def verify_icons() -> None:
    """Check launcher geometry and reject RGB-only adaptive foregrounds."""
    resources = ROOT / "android/app/src/main/res"
    densities = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
    for density, legacy_size in densities.items():
        expected = {
            "ic_launcher.png": legacy_size,
            "ic_launcher_round.png": legacy_size,
            "ic_launcher_foreground.png": legacy_size * 9 // 4,
        }
        for name, size in expected.items():
            path = resources / f"mipmap-{density}" / name
            data = path.read_bytes()
            if len(data) < 33 or data[:8] != b"\x89PNG\r\n\x1a\n" or data[12:16] != b"IHDR":
                fail(f"invalid launcher PNG: {path.relative_to(ROOT)}")
            width, height, bit_depth, color_type = struct.unpack(">IIBB", data[16:26])
            if (width, height) != (size, size) or bit_depth != 8 or color_type != 6:
                fail(f"launcher geometry/RGBA mismatch: {path.relative_to(ROOT)}")
    for name in ("ic_launcher.xml", "ic_launcher_round.xml"):
        adaptive = text(resources / "mipmap-anydpi-v26" / name)
        require(adaptive, ["@color/ic_launcher_background", "@mipmap/ic_launcher_foreground"],
                f"adaptive launcher {name}")


def main() -> None:
    commit = subprocess.check_output(
        ["git", "-C", str(UPSTREAM), "rev-parse", "HEAD"], text=True
    ).strip()
    if commit != EXPECTED_COMMIT:
        fail(f"upstream commit {commit}, expected {EXPECTED_COMMIT}")

    derivation = subprocess.check_output(
        [sys.executable, str(ROOT / "scripts/build_hzh4_port.py"), "--check"],
        text=True,
    )
    print(derivation, end="")
    ko = JNI / "ko/dirtyfrag-android16-5.4.ko"
    if sha256(ko) != EXPECTED_KO_SHA256 or TARGET_RELEASE not in ko.read_bytes():
        fail("derived df_self hash or exact HZH4 vermagic differs")
    kko = ASSETS / "kko"
    kko_bytes = kko.read_bytes()
    if sha256(kko) != EXPECTED_KKO_SHA256 or TARGET_RELEASE not in kko_bytes:
        fail("derived KernelSU hash or exact HZH4 vermagic differs")
    # do_get_info in the pinned kko: version=32601 and features=5/UAPI=2.
    if struct.unpack_from("<4I", kko_bytes, 0x9D48) != (32601, 0, 0, 0):
        fail("pinned KernelSU get_info version constants differ")
    if kko_bytes[0x29324:0x2932C] != bytes.fromhex("a80080d24800c0f2"):
        fail("pinned KernelSU get_info features/UAPI instructions differ")

    for name, expected_hash in EXPECTED_SUPPORT_SHA256.items():
        packaged = ASSETS / name
        upstream = UPSTREAM / "app/src/main/assets" / name
        if sha256(packaged) != expected_hash or packaged.read_bytes() != upstream.read_bytes():
            fail(f"KernelSU support asset differs from pinned upstream: {name}")

    shell = text(JNI / "libbase_hzh4.S")
    require(shell, [
        ".org 1160, 0", ".org 1168, 0", "libbase_hzh4_first_inst_copy:",
        "(ko_target_end - ko_target) != 48",
        "/vendor/bin/insmod", "u:r:vendor_modprobe:s0",
        "O_WRONLY|O_CREAT|O_TRUNC|O_CLOEXEC", "SYS_getuid", "SYS_gettid",
        "CLONE_CHILD_SETTID | CLONE_CHILD_CLEARTID | SIGCHLD",
        'exec_marker:      .asciz "/dev/dfEX"',
        'sh_path:          .asciz "/system/bin/sh"',
        'daemon_path:      .asciz "/data/user_de/0/br.org.galaxyrootexplore/f"',
        "mov x8, #SYS_wait4", "mov x8, #SYS_execve",
    ], "compact direct-exec stage")
    forbid(shell, [
        "/dev/dfP0", "/dev/dfH", "/dev/dfPROBE", "/dev/dfROOTED",
        "/dev/dfr0", "/dev/dfr1", "/dev/dfC1", "/dev/dfC2",
        "/dev/dfG0", "/dev/dfX0", "/dev/dfE1", "/dev/dfWB",
        "/dev/dfSK", "/dev/dfBT", "/dev/dfLI", "/dev/dfm0", "/dev/dfws",
        "/dev/.sud", "SYS_init_module", "SYS_finit_module", "kernelsu", "ksud",
        "SYS_socket", "SYS_bind", "SYS_listen", "SYS_accept", "SYS_connect",
        "SYS_setsid", "dash_c", "sh -c", "worker_pid_file", "/dev/dfWPID",
    ], "compact direct-exec stage")
    markers = set(re.findall(r'\.asciz\s+"(/dev/[^"\n]+)"', shell))
    if markers != {"/dev/df", "/dev/dfEX"}:
        fail(f"compact stage marker set differs: {sorted(markers)}")
    ordered(shell, ["mov x8, SYS_getuid", "mov x8, SYS_gettid", "adr x1, mutex_file"],
            "uid/tid gate")
    ordered(shell, [
        "mov x8, #SYS_wait4", "ldr w1, [sp, 20]", "cbnz w1, worker_cleanup",
        "adr x1, exec_marker", "adr x0, sh_path", "adr x0, daemon_path",
        "mov x8, #SYS_execve", "mov x0, #127",
    ], "worker direct exec after trusted loader")
    if shell.count("mov x8, #SYS_execve") != 2:
        fail("stage must contain only the trusted-loader and worker-daemon execve calls")
    if shell.index("b libbase_hzh4_first_inst_copy") > shell.index(".org 1160, 0"):
        fail("return path must branch over the unreachable stage padding")
    ordered(shell, [
        ".org 1160, 0", ".Lhzh4_first_inst_copy:", "stp x29, x30, [sp, #-32]!",
        "b end", ".org 1168, 0", ".Lhzh4_stage_end:",
    ], "structural assembly layout guards")
    forbid(shell, [".if (.Lhzh4_"], "unsupported LLVM label-difference assertions")

    native = text(JNI / "exp_hzh4.c")
    require(native, [
        "SM-G990E", "r9s", "G990EXXSOHZH4", '"16"', '"36"', "2026-08-05",
        'kHzH4Kernel[] = "5.4.242-32179049-abG990EXXSOHZH4"',
        'kHookLibrary[] = "/system/lib64/libbase.so"',
        'kHookSymbol[] = "_ZN7android4base12StringPrintfEPKcz"',
        "kExpectedHookOffset = 0x17e20", "kExpectedShellOffset = 0x2bb60",
        "kExpectedFirstInsn = 0xd104c3ff", "padded > 1168",
        "libbase_hzh4_len != 1168", "libbase_hzh4_first_inst_copy - libbase_hzh4_data",
        "native_hzh4_preflight", "preflight_hook_staging",
        "read_vendor_content(kHzH4KoTargetBytes - 16", "patch #2 verification failed",
        "prepare_hook", "arm_hook", "trampoline remains disarmed",
        "cannot allocate the libbase restoration backup",
        "cannot preserve the original libbase staging bytes",
        "@phase native_settle_pages", "@phase native_arm_hook",
        "@phase native_hook_armed", "@phase native_dfself_broker_trigger",
        "native_daemon_ready", "@phase native_cleanup",
        "@phase native_restore_trampoline", "@phase native_restore_trampoline_verified",
        "@phase native_restore_quiesced", "@phase native_root_service_guard",
        "@phase native_root_service_external", "g_root_service_external",
        "nativeMarkRootServiceExternal", 'access("/dev/df", F_OK)',
        'access("/dev/dfEX", F_OK)', 'access("/dev/dfm0", F_OK)',
        "@phase native_restore_shellcode",
        "@phase native_restore_shellcode_verified", "@phase native_cleanup_complete",
        "int cleanup_rc = restore_hook", "if (rc == 0) rc = 5",
        "report_insmod_error", "st.st_mtime < trigger_time",
        "external FIFO root service ready; id still unproven",
        "worker entered direct exec; external uid still unproven", "native_worker_exec",
        "libbase uid/tid gate passed; mutex acquired",
        "g_round0_bad = 0", "g_round0_bad != 0",
        "round-0 divergence: vendor df_self", "crash_dump + vendor + libbase",
        "hook remains disarmed", "window_abort_requested", "createOrphanProcess",
    ], "native executor")
    forbid(native, [
        "strncpy(libbase_hzh4_ko_target", "libbase_hzh4_ko_target[63]",
        "native_sud_exec", "native_fullclone", "jstring sudPath",
        "nativeMarkStageWorkerStopped", "g_stage_worker_stopped",
        "native_stage_worker_guard", "native_stage_worker_stopped", "/dev/.sud",
        "SIGSTOP", "SIGKILL", "g_round0_bad > 150", "module_vermagic", "loadKsu", "ksud", "kko",
    ], "native executor")
    images = re.findall(r'\.incbin \\"ko/([^\"]+)\\"', native)
    if images != ["dirtyfrag-android16-5.4.ko"]:
        fail(f"native executor must embed only the HZH4 df_self: {images}")
    ordered(native, [
        "if (libbase_hzh4_len != 1168 ||",
        "if (native_hzh4_preflight(reporter)) goto done;",
        "if (preflight_hook_staging(reporter)) goto done;",
        "if (patch_ko(reporter)) goto done;",
        'REPORTLN("@phase native_patch_libbase_hzh4")',
        'REPORTLN("@phase native_settle_pages")',
        'REPORTLN("@phase native_arm_hook")',
        'REPORTLN("@phase native_hook_armed")',
        'REPORTLN("@phase native_dfself_broker_trigger")',
    ], "native preflight/arm")
    if native.count("g_round0_bad += (int)bad;") != 2:
        fail("both the generic and vendor readback paths must feed the round-0 gate")
    generic_patch = native[native.index("static int patch_checked"):
                           native.index("static int patch_ko")]
    vendor_patch = native[native.index("static int patch_ko"):
                          native.index("static int prepare_hook")]
    for name, section in (("generic", generic_patch), ("vendor", vendor_patch)):
        ordered(section, [
            "if (round == 0) {", "g_round0_bad += (int)bad;", "if (!bad)",
        ], f"{name} first-round-only divergence accounting")
    ordered(native, [
        'REPORTLN("@phase native_libbase_hzh4_prepared")',
        'REPORTLN("@phase native_stray_check")',
        "crash_dump + vendor + libbase", "if (g_round0_bad != 0)",
        'REPORTLN("@phase native_settle_pages")', 'REPORTLN("@phase native_arm_hook")',
    ], "strict pre-arm divergence gate")
    strict_gate = native[native.index('REPORTLN("@phase native_stray_check")'):
                         native.index('REPORTLN("@phase native_settle_pages")')]
    ordered(strict_gate, [
        "if (g_round0_bad != 0)", "hook remains disarmed", "goto done;",
    ], "fail-closed divergence abort")
    arm = native.index('REPORTLN("@phase native_arm_hook")')
    trigger = native.index('REPORTLN("@phase native_dfself_broker_trigger")')
    if "usleep(" in native[arm:trigger]:
        fail("the armed-hook window must not contain the old settling sleep")
    if native.count("window_abort_requested(reporter)") < 5:
        fail("foreground cancellation guards are incomplete")
    marker_array = native[native.index("} markers[] = {"):native.index("int seen[", native.index("} markers[] = {"))]
    forbid(marker_array, ["dfP0", "dfH", "dfr0", "dfr1", "dfSK", "dfBT", "dfLI"],
           "compact marker polling")
    require(marker_array, ['"/dev/dfm0"', '"/dev/dfEX"', '"/dev/df"'],
            "compact marker polling")
    require(native, [
        'int early_external_exec = has_marker("/dev/dfEX")',
        "|| early_external_exec || early_daemon || early_rooted",
    ], "same-boot direct-exec marker guard")
    poll = native[native.index("for (int elapsed = 0; elapsed < 30000;"):]
    marker_loop = poll.index("for (size_t j")
    if "usleep(" in poll[:marker_loop]:
        fail("marker polling must run once before sleeping")
    restoration = native[native.index("static int restore_hook"):native.index("static void fadvise_drop")]
    ordered(restoration, [
        'access("/dev/df", F_OK)', 'access("/dev/dfEX", F_OK)',
        'access("/dev/dfm0", F_OK)', "@phase native_root_service_guard",
        "if (!g_root_service_external)", "keeping libbase untouched", "return -1",
        "@phase native_root_service_external", "@phase native_restore_trampoline",
        "patch_checked(r->lib, (char *)r->tramp_orig",
        "@phase native_restore_trampoline_verified", "usleep(250000)",
        "@phase native_restore_quiesced", "@phase native_restore_shellcode",
        "patch_checked(r->lib, r->shell_orig", "@phase native_restore_shellcode_verified",
    ], "external-service native restoration")
    if "patch_file_cbc" in restoration:
        fail("native restoration must use verified patch_checked writes")
    ordered(native, [
        "int cleanup_rc = restore_hook", "@phase native_cache_drop",
        "@phase native_cleanup_complete", "if (rc == 0) rc = 5",
    ], "cleanup result gate")

    runner = text(JAVA / "df/root/ExploitRunner.java")
    require(runner, [
        'System.loadLibrary("exp_hzh4")', "nativeRunAll(gatedReporter",
        "triggerGate.shouldStart", "triggerGate.shouldStop", "propertyTrafficStop", "stopPropertyTrafficAndWait",
        "traffic.interrupt()", "traffic.join()", "VendorTarget.inventoryBackedSize",
        "VendorTarget.HZH4_PATH", "confirmRootUid", "sudShellExact",
        "RootEvidence.isZero(output)", 'new File("/dev/dfROOTED")',
        "markerBefore", "freshMarker", "RootSession.rootUidConfirmed = true",
        "attachRootChannel", "prepareRootRestoration", "verifyRootEnvironment", "writeRootCommand",
        "RootSession.rootChannelReady", "RootSession.rootServiceExternal",
        "nativeMarkRootServiceExternal", 'stageAsset(ctx, reporter, "hzh4-root-daemon.sh", "f", false)',
        'ROOT_FIFO = "/dev/dfFC"', 'ROOT_FIFO_READY = "/dev/dfFR"',
        "android.system.Os.open", "RootEvidence.isRootChannelReady",
        "lastShellOutput", "exactZeroCommand", "DF_SELF_DMESG_COMMAND",
        "java_dfself_dmesg", "java_dfself_selinux", "java_dfself_swappiness",
        "java_dfself_writeback", "diagnostic only; gates remain mandatory",
        'cat /sys/fs/selinux/enforce', 'cat /proc/sys/vm/swappiness', '[ -e /dev/dfWB ]',
        "id -u >/dev/dfOUT 2>&1&&[", "echo R>/dev/dfROOTED;echo D>/dev/dfD",
        "loadKsu", "stageAsset", "hzh4-ksu-load.sh", "CLEAR_KSU_EVIDENCE_COMMAND",
        "rm -f /dev/dfKsu*>/dev/dfOUT", "RootEvidence.isKsuDeployRcZero",
        "RootEvidence.isKsuRcZero", "RootEvidence.isKsuInfo",
        "RootSession.kernelSuConfirmed = true",
    ], "Java runner")
    forbid(runner, [
        "probeSud", "readSudrc", 'System.loadLibrary("exp")', "/proc/modules",
        "prepareRootChannelAndSuspendWorker", "disposeStageWorker", "stageWorkerStopped",
        "stageWorkerDisposed", "nativeMarkStageWorkerStopped", "setsid", "kill -STOP",
        "kill -KILL", "readStageWorkerPid", "getPeerCredentials", "android.net.Credentials",
        "LocalSocket", "SocketChannel", "/dev/.sud", "stopTraffic[", "completeRootBootstrap",
    ], "Java runner")
    if runner.count("traffic.start()") != 1:
        fail("property traffic must have exactly one gated start")
    close_window = runner[runner.index("public static void closeWindow"):
                          runner.index("public static int run")]
    ordered(close_window, ["stopPropertyTrafficAndWait();", "nativeCloseWindow();"],
            "traffic stop before native restoration")
    callback = runner[runner.index("IReporter gatedReporter"):runner.index("try {", runner.index("IReporter gatedReporter"))]
    ordered(callback, [
        "reporter.report(message);", "triggerGate.shouldStop(message)",
        "stopPropertyTrafficAndWait();", "triggerGate.shouldStart(message)",
    ], "cleanup callback traffic barrier")
    require(runner, [
        "finally {\n            stopPropertyTrafficAndWait();\n            transform.close();",
    ], "traffic stopped before IPsec teardown")
    ordered(runner, [
        'stageAsset(ctx, reporter, "hzh4-root-daemon.sh", "f", false)',
        "nativeRunAll(gatedReporter",
    ], "stage trusted FIFO script before arming the native chain")
    attach = runner[runner.index("public static boolean attachRootChannel"):
                    runner.index("public static void prepareRootRestoration")]
    ordered(attach, [
        "RootSession.rootChannelReady = false", "RootSession.rootServiceExternal = false",
        "RootSession.foreground", "RootEvidence.isRootChannelReady(readDeviceText(ROOT_FIFO_READY))",
        "if (!ready)", "RootSession.rootChannelReady = true", "java_root_channel_ready",
    ], "external FIFO attach")
    preparation = runner[runner.index("public static void prepareRootRestoration"):
                         runner.index("public static boolean verifyRootEnvironment")]
    ordered(preparation, [
        "if (!RootSession.rootChannelReady || !RootSession.rootUidConfirmed)",
        "if (!RootSession.foreground)", "stopPropertyTrafficAndWait();",
        "nativeMarkRootServiceExternal();",
        "RootSession.rootServiceExternal = true", "java_root_service_external",
    ], "immediate external-root restoration handoff")
    forbid(preparation, [
        "sudShellExact", "exactZeroCommand", "java_dfself", "cat /sys/fs/selinux",
    ], "no root commands inside the live-hook restoration handoff")
    environment = runner[runner.index("public static boolean verifyRootEnvironment"):
                         runner.index("public static boolean loadKsu")]
    ordered(environment, [
        "if (!RootSession.rootChannelReady || !RootSession.rootUidConfirmed",
        "|| !RootSession.rootServiceExternal)", "if (!RootSession.foreground)",
        "java_dfself_dmesg", "sudShellExact(reporter, DF_SELF_DMESG_COMMAND, 15)",
        "diagnostic only; gates remain mandatory", "java_dfself_selinux",
        '"cat /sys/fs/selinux/enforce', "java_dfself_swappiness",
        '"cat /proc/sys/vm/swappiness', "java_dfself_writeback", '"[ -e /dev/dfWB ]',
        "if (!writebackClosed || !selinuxPermissive || !swappinessZero) return false;",
        "java_root_environment",
    ], "post-restoration df_self environment gates")
    write_command = runner[runner.index("private static void writeRootCommand"):
                           runner.index("private static boolean sudShellInternal")]
    ordered(write_command, [
        "if (!RootSession.rootChannelReady)", "android.system.Os.open",
        "ROOT_FIFO", "android.system.OsConstants.O_WRONLY",
    ], "FIFO-only root command transport")
    identity = re.search(r'ROOT_IDENTITY_COMMAND =\s*\n?\s*"([^"]*(?:\\"[^"]*)*)"', runner)
    if not identity:
        fail("identity command is missing")
    identity_command = identity.group(1).replace('\\"', '"')
    if len(identity_command.encode("utf-8")) > 95:
        fail("identity command exceeds the reviewed compact-command budget")
    cleanup = re.search(r'CLEAR_KSU_EVIDENCE_COMMAND =\s*\n?\s*"([^"]+)"', runner)
    if not cleanup:
        fail("KernelSU evidence cleanup command is missing")
    if len(cleanup.group(1).encode("utf-8")) > 95:
        fail("KernelSU cleanup command exceeds the reviewed compact-command budget")
    dmesg_command = "dmesg 2>&1|grep -E 'dfs:|denied'|tail -n 40>/dev/dfOUT 2>&1;echo D>/dev/dfD"
    if dmesg_command not in runner or len(dmesg_command.encode("utf-8")) > 95:
        fail("df_self dmesg diagnostic is absent or exceeds the command budget")
    load = runner[runner.index("public static boolean loadKsu"):]
    ordered(load, [
        "if (!RootSession.rootUidConfirmed || !RootSession.rootServiceExternal)", "stageAsset",
        "sudShellExact(reporter, CLEAR_KSU_EVIDENCE_COMMAND",
        "RootEvidence.isZero(lastShellOutput)", 'sudShell(reporter, "sh " + appDir + "/deploy.sh"',
        "RootEvidence.isKsuDeployRcZero", "RootSession.foreground",
        'sudShell(reporter, "sh /data/adb/ksu/hzh4-ksu-load.sh"',
        "RootEvidence.isKsuRcZero", "RootEvidence.isKsuInfo",
        "if (!confirmRootUid(reporter))", "RootSession.kernelSuConfirmed = true",
    ], "KernelSU proof order")
    if load.count("RootSession.kernelSuConfirmed = true") != 1:
        fail("KernelSU confirmation must have exactly one write site")

    evidence = text(JAVA / "df/root/RootEvidence.java")
    require(evidence, [
        '"DFKSU_RC=0".equals(value.trim())',
        '"DFKSU_DEPLOY_RC=0".equals(value.trim())',
        '"READY=1".equals(value.trim())',
        'value.split("\\\\R", -1)', 'line.equals("version: 32601")',
        'line.equals("uapi_version: 2")', 'line.equals("lkm: true")',
    ], "strict evidence parser")
    forbid(evidence, ['value.trim().split("\\\\R", -1)'], "strict evidence parser")

    plugin = text(JAVA / "br/org/galaxyrootexplore/RootEnginePlugin.java")
    require(plugin, [
        'new File("/dev/dfm0")', '"/dev/dfEX"', '"/dev/dfFC"', '"/dev/dfFR"',
        "ExploitRunner.attachRootChannel(reporter)", "java_daemon_fifo",
        "ExploitRunner.startFlightRecorder(context, reporter)", "java_flight_recorder",
        "ExploitRunner.confirmRootUid(reporter)", "java_root_identity",
        "result.put(\"kernelLog\"", "result.put(\"previousBootLog\"",
        "result.put(\"bootReason\"", "result.put(\"bootReasonSummary\"",
        "ExploitRunner.flightRecorderHighlights", "ExploitRunner.flightRecorderHead",
        "ExploitRunner.flightRecorderCensus", "kernelLogHighlights",
        # hzh4.11 shipped a battery gate that never fired: the capacity property
        # answered "unknown" and the check failed open. The reading now comes from
        # the sticky broadcast with the property as fallback, and a low value warns.
        "battery()", "EXTRA_LEVEL", "EXTRA_SCALE", "EXTRA_PLUGGED",
        "battery.level < 50", "batterySource", "result.put(\"batteryLevel\"",
        "keepCpuAwake(true)", "keepCpuAwake(false)", "PowerManager.PARTIAL_WAKE_LOCK",
        "java_root_confirmed", "java_native_restored", "java_cleanup_root_confirmed",
        "java_kernelsu_confirmed",
        "ExploitRunner.prepareRootRestoration(reporter)",
        "ExploitRunner.verifyRootEnvironment(reporter)",
        "java_cleanup_only", "java_complete", "AttemptJournal", "interruptedPhase",
        "requireForeground", "RootTarget.evaluate", "Build.VERSION.SECURITY_PATCH",
        "isCompatibleManagerInstalled", "MANAGER_VERSION", '"root-only"', '"cleanup-only"',
        "RootSession.rootUidConfirmed", "RootSession.rootServiceExternal = false",
        "RootSession.kernelSuConfirmed",
    ], "Java controller")
    forbid(plugin, [
        "startShizuku", "moe.shizuku", "probeSud", "prepareRootChannelAndSuspendWorker",
        "disposeStageWorker", "stageWorkerStopped", "stageWorkerDisposed", "/dev/.sud",
        "completeRootBootstrap",
    ], "Java controller")
    ordered(plugin, [
        "ExploitRunner.attachRootChannel(reporter)",
        "ExploitRunner.startFlightRecorder(context, reporter)",
        'ExploitRunner.checkpoint(reporter, "java_flight_recorder")',
        'ExploitRunner.checkpoint(reporter, "java_root_identity")',
        "ExploitRunner.confirmRootUid(reporter)",
        'ExploitRunner.checkpoint(reporter, "java_root_confirmed")',
        "ExploitRunner.prepareRootRestoration(reporter)",
        "ExploitRunner.closeWindow()", "exploit.get(310, TimeUnit.SECONDS)",
        'ExploitRunner.checkpoint(reporter, "java_native_restored")',
        "O daemon externo não confirmou uid=0 depois da restauração.",
        'ExploitRunner.checkpoint(reporter, "java_cleanup_root_confirmed")',
        "ExploitRunner.verifyRootEnvironment(reporter)",
        "ExploitRunner.loadKsu(context, reporter)",
    ], "external root/immediate restore/post-cleanup gates/KernelSU order")
    restoration_handoff = plugin[
        plugin.index('ExploitRunner.checkpoint(reporter, "java_root_confirmed")'):
        plugin.index('ExploitRunner.checkpoint(reporter, "java_native_restored")')]
    forbid(restoration_handoff, [
        "java_dfself", "verifyRootEnvironment", "cat /sys/fs/selinux", "cat /proc/sys/vm/swappiness",
    ], "no df_self commands before native restoration")
    if plugin.count("ExploitRunner.confirmRootUid(reporter)") != 2:
        fail("controller must prove uid=0 before restoration and again after cleanup")
    final_start = plugin.index("if (chainCompleted) {", plugin.index("private void runChain"))
    final_result = plugin[final_start:plugin.index("running = false;", final_start)]
    ordered(final_result, [
        'String finalState = !RootSession.rootUidConfirmed ? "failed"',
        ': !cleanupConfirmed ? "root-only"',
        ': RootSession.kernelSuConfirmed ? "complete" : "cleanup-only"',
        "AttemptJournal.finish(context, finalState, finalPhase)",
    ], "distinct post-root journal states")

    target = text(JAVA / "br/org/galaxyrootexplore/RootTarget.java")
    require(target, [
        'MODEL = "SM-G990E"', 'CODENAME = "r9s"',
        'FIRMWARE = "G990EXXSOHZH4"',
        'KERNEL = "5.4.242-32179049-abG990EXXSOHZH4"',
        'ANDROID = "16"', '!"36".equals(clean(sdk))',
        'SECURITY_PATCH = "2026-08-05"', "!SECURITY_PATCH.equals(clean(securityPatch))",
        'ABI = "arm64-v8a"', 'MANAGER_PACKAGE = "me.weishu.kernelsu"',
        "MANAGER_VERSION = 32601L",
    ], "exact Java target")

    vendor = text(JAVA / "df/root/VendorTarget.java")
    require(vendor, [
        "/vendor/lib64/libstagefright_flacdec.so", "106_120L",
        "10_448L", "NATIVE_PATH_BUFFER_BYTES = 48",
    ], "vendor target")

    cmake = text(JNI / "CMakeLists.txt")
    require(cmake, [
        "add_library(exp_hzh4 SHARED exp_hzh4.c libbase_hzh4.S elf_parser.c)",
        "target_link_libraries(exp_hzh4 log)", "ko/dirtyfrag-android16-5.4.ko",
    ], "CMake isolation")
    forbid(cmake, ["add_library(exp ", "libcxx.S", "module_vermagic"], "CMake isolation")
    for obsolete in ("exp.c", "libcxx.S", "module_vermagic.c", "module_vermagic.h"):
        if (JNI / obsolete).exists():
            fail(f"obsolete native target remains: {obsolete}")

    loader = text(ASSETS / "hzh4-ksu-load.sh")
    require(loader, [
        "/vendor/bin/insmod /dev/k.ko nokprobe=1 allow_shell=1 nopolicy=1 dpolicy_inject=1",
        "mrun.sh\" mounts", "mrun.sh\" services", "SYS_KSUD=/system_ext/bin/ksud",
        "debug info", "^version: 32601$", "^uapi_version: 2$", "^lkm: true$",
        "DFKSU_RC=0", "pre-existing kernelsu module will not be adopted",
    ], "HZH4 KernelSU loader")
    ordered(loader, [
        "/vendor/bin/insmod /dev/k.ko",
        "grep -q '^kernelsu ' /proc/modules 2>/dev/null || fail 95",
        'mrun.sh" mounts', 'mrun.sh" services', 'debug info > "$INFO_FILE"',
        "^version: 32601$", "^uapi_version: 2$", "^lkm: true$", 'echo "DFKSU_RC=0"',
    ], "KernelSU loader proof order")
    deploy = text(ASSETS / "deploy.sh")
    require(deploy, [
        "DFKSU_DEPLOY_RC=0", "hzh4-ksu-load.sh", "kko", "ksudshim.sh",
        '"$D/bin/su"', '"$D/bin/ksud"', '"$D/bin/busybox"',
        "cmp \"$A/kko\" \"$D/kko\"", "cmp \"$A/ksud\" \"$D/bin/ksud\"",
    ], "KSU deploy")
    forbid(deploy, ["splicehelper", "e2s-load", "mrun.sh\" hint"], "KSU deploy")
    root_daemon = text(ASSETS / "hzh4-root-daemon.sh")
    require(root_daemon, [
        "/system/bin/sh", "F=/dev/dfFC", "R=/dev/dfFR", "RC=/dev/dfFRC",
        "M=/dev/dfm0", "L=/dev/dfFL", "mkfifo \"$F\"", "chmod 0666 \"$F\"",
        "exec 3<>\"$F\"", "echo 'READY=1' > \"$R\"", "echo 1 > \"$M\"",
        "while IFS= read -r cmd <&3", "/system/bin/sh -c \"$cmd\"",
        "DFROOT_CHANNEL_RC=", 'rm -f "$R" "$M"',
    ], "persistent root FIFO daemon")
    forbid(root_daemon, [
        "mprotect", "mmap", "/data/local/tmp", "setsid", "nohup", "/dev/.sud",
    ], "persistent root FIFO daemon")
    ordered(root_daemon, [
        'rm -f "$F" "$R" "$RC" "$M"', 'mkfifo "$F"', 'chmod 0666 "$F"',
        'exec 3<>"$F"', 'echo \'READY=1\' > "$R"', 'echo 1 > "$M"',
        'while IFS= read -r cmd <&3',
    ], "FIFO readiness before daemon-ready publication")

    recorder = text(ASSETS / "hzh4-flight-recorder.sh")
    require(recorder, [
        "@recorder start", "@pstore", "/dev/kmsg", "dmesg -w", "sync",
        "k9.log", "/data/local/tmp/hzh4-k9.log", "% 5000", "tail -c 262144",
        "console-ramoops", "last_kmsg",
        # hzh4.10: one-shot snapshot of the whole ring buffer plus a detached
        # syncer, so the newest lines are on disk before the device resets.
        "@recorder snapshot", "dmesg >> \"$LOG\"", "syncer()", "kill \"$SYNCER\"",
        # hzh4.11: flush only the evidence file; a global sync() also pushes the
        # exploit's dirty pages during the window under observation.
        "flush()", "sync \"$LOG\"",
    ], "hzh4.10 flight recorder")
    # hzh4.9 flushed from inside the read loop and fell behind the live edge on
    # the resume backlog, losing exactly the lines around the failure.
    forbid(recorder, ["if [ $((lines % 200)) -eq 0 ]", "*watchdog*|*RKP*"],
           "hzh4.10 flight recorder must not flush per line")
    if "\nsync\n" in recorder:
        fail("hzh4.11 flight recorder must not issue a global sync")
    forbid(recorder, [
        "insmod", "df_self", "kko", "execve", "kernel_write", "/dev/df\"",
        "setenforce", "patch_", "dfROOTED", "dfFC",
    ], "hzh4.9 flight recorder must not touch the chain")
    require(runner, [
        "FLIGHT_RECORDER_NAME", "resetFlightRecorder", "startFlightRecorder",
        "readFlightRecorder", "readPreviousBootEvidence", "appendFlightMarker",
        "flightRecorderAgeSeconds", "hzh4-flight-recorder.sh", "@app ",
        "flightRecorderHighlights", "flightRecorderCensus", "readFlightRecorderWhole",
    ], "hzh4.9 evidence capture")
    forbid(runner, ["kernel_write", "syscall(__NR_syslog", "SYS_syslog"],
           "hzh4.9 evidence capture")

    journal = text(JAVA / "df/root/AttemptJournal.java")
    require(journal, [
        "hzh4-attempt.log", "appendLog", "getFD().sync()", "root-only", "cleanup-only",
        "interruptedBy", "createDeviceProtectedStorageContext",
    ], "crash journal")
    gate = text(JAVA / "df/root/TriggerGate.java")
    require(gate, [
        '"@phase native_dfself_broker_trigger"', '"@phase native_cleanup"',
        "shouldStop", "consumed = true",
    ], "one-shot trigger and cleanup gates")

    boot = text(JAVA / "df/root/BootEvidence.java")
    require(boot, [
        "sys.boot.reason", "ro.boot.bootreason", "/proc/cmdline", "androidboot.bootreason=",
        "hasReason", "SystemProperties",
    ], "bootloader verdict probe")
    forbid(boot, ["Runtime.getRuntime", "ProcessBuilder", "exec("],
           "bootloader verdict probe must not execute anything")

    manifest = text(JAVA.parent / "AndroidManifest.xml")
    require(manifest, ['<package android:name="me.weishu.kernelsu" />',
                       'android.permission.WAKE_LOCK'], "Android manifest")
    forbid(manifest, ["RECEIVE_BOOT_COMPLETED", "BootReceiver", "USE_FULL_SCREEN_INTENT"],
           "Android manifest")

    package = json.loads(text(ROOT / "package.json"))
    if package["version"] != "0.3.15-hzh4.11":
        fail("package version is not the HZH4.11 revision")
    require(text(ROOT / "android/app/build.gradle"),
            ["versionCode 25", 'versionName "0.3.15-hzh4.11"'], "Android version")
    workflow = text(ROOT / ".github/workflows/validate.yml")
    require(workflow, [
        "RELEASE_TAG: v0.3.15-hzh4.11", "Galaxy-Root-Explore-0.3.15-hzh4.11-debug.apk",
        "não altera a cadeia de exploração", "NÃO REPITA ESTA BUILD",
        "hzh4.7", "hzh4.8", "hzh4.9", "k9.log", "pstore", "bootreason",
    ], "release version and experimental warning")
    lock = json.loads(text(ROOT / "package-lock.json"))
    if lock["version"] != package["version"] or lock["packages"][""]["version"] != package["version"]:
        fail("package-lock version differs from package.json")
    ui = text(ROOT / "src/pages/OneClickRootPage.tsx")
    require(ui, [
        "ROOT_MANAGER_URL", "KERNELSU NÃO CONFIRMADO", "32601/UAPI 2",
        "0.3.15-hzh4.11", "java_daemon_fifo", "java_flight_recorder",
        "bootReasonSummary", "motivo do último reboot",
        "lowBattery", "destaques no arquivo inteiro", "bateria abaixo de 50%",
        "java_root_service_external", "Evidência do kernel",
        "java_dfself_dmesg", "java_dfself_selinux", "java_dfself_swappiness",
        "java_dfself_writeback", "java_root_environment",
        "java_cleanup_root_confirmed", "native_root_service_guard",
    ], "minimal UI")
    forbid(ui, [
        "java_daemon_socket", "java_stage_worker", "native_stage_worker", "SIGSTOP", "SIGKILL",
    ], "minimal UI")
    catalog = text(ROOT / "src/data/methods.ts")
    require(catalog, [
        "supportedModels: ['SM-G990E']", "supportedCodenames: ['r9s']",
        "androidRelease: '16'", "sdk: '36'", "securityPatch: '2026-08-05'",
        "abi: 'arm64-v8a'", "verification: 'experimental-derived'",
    ], "exact web catalog")
    compatibility = text(ROOT / "src/lib/compatibility.ts")
    require(compatibility, [
        "target.androidRelease === device.androidRelease.trim()",
        "target.sdk === device.sdk.trim()",
        "target.securityPatch === device.securityPatch.trim()",
        "target.abi === device.abi.trim()",
    ], "exact web target comparison")

    # Keep the active V12 tree exclusive to HZH4. Binary assets and the pinned
    # upstream submodule are checked separately above, not scanned as text.
    active_roots = [
        ROOT / "android/app/src/main", ROOT / "src", ROOT / "docs",
        ROOT / ".github/workflows", ROOT / "scripts",
    ]
    text_suffixes = {".c", ".css", ".gradle", ".h", ".html", ".java", ".json", ".md",
                     ".py", ".S", ".sh", ".ts", ".tsx", ".txt", ".xml", ".yml"}
    active_files = [ROOT / "README.md", ROOT / "SECURITY.md", ROOT / "NOTICE",
                    ROOT / "package.json"]
    for active_root in active_roots:
        for path in active_root.rglob("*"):
            if path.is_file() and path.suffix in text_suffixes and path != Path(__file__).resolve():
                active_files.append(path)
    for path in active_files:
        forbid(text(path), ["S24", "SM-S926", "e2s-load"],
               f"exclusive HZH4 tree: {path.relative_to(ROOT)}")

    verify_icons()
    print(f"HZH4 V12 static invariants verified with upstream {commit[:12]}.")
    print("KernelSU assets are pinned to 32601/UAPI 2; root and KernelSU have separate proof gates.")
    print("Launcher legacy, round and RGBA adaptive resources verified.")
    print("post-hzh4.11 keeps the reproved hzh4.7 chain byte-identical: it fixes the battery reading that failed open and warns instead of blocking.")
    print("Static checks add no physical evidence; hzh4.7, hzh4.8 and hzh4.9 rebooted and this revision is still not a correction.")


if __name__ == "__main__":
    try:
        main()
    except (OSError, subprocess.SubprocessError) as error:
        fail(str(error))
