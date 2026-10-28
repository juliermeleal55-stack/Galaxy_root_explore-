#!/usr/bin/env python3
"""Static invariants for the experimental SM-G990E HZH4 V12 chain.

This checks source/provenance and ordering only. It does not claim physical
compatibility, exploit success, daemon availability, or uid=0 on a device.
"""
from __future__ import annotations

import hashlib
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
JNI = ROOT / "android/app/src/main/jni"
JAVA = ROOT / "android/app/src/main/java"
UPSTREAM = ROOT / "third_party/dfroot-s21"
EXPECTED_COMMIT = "5770730529430497d964dba91591df279e994c81"
EXPECTED_KO_SHA256 = "1394aa2cb914e4390fc21ebb76199a5bf60861f6464c52868297a2a294aaf4bd"
TARGET_RELEASE = b"5.4.242-32179049-abG990EXXSOHZH4"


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

    shell = text(JNI / "libbase_hzh4.S")
    require(shell, [
        ".org 1160, 0", "libbase_hzh4_first_inst_copy:",
        "(libbase_hzh4_first_inst_copy - libbase_hzh4_data) != 1160",
        "(libbase_hzh4_end - libbase_hzh4_data) != 1168",
        "(ko_target_end - ko_target) != 48",
        "/vendor/bin/insmod", "u:r:vendor_modprobe:s0",
        "O_WRONLY|O_CREAT|O_TRUNC|O_CLOEXEC", "SYS_getuid", "SYS_gettid",
        "CLONE_CHILD_SETTID | CLONE_CHILD_CLEARTID | SIGCHLD",
        "SYS_socket", "SYS_bind", "SYS_listen", "SYS_execve",
    ], "compact stage")
    forbid(shell, [
        "/dev/dfP0", "/dev/dfH", "/dev/dfPROBE", "/dev/dfROOTED",
        "/dev/dfr0", "/dev/dfr1", "/dev/dfC1", "/dev/dfC2",
        "/dev/dfG0", "/dev/dfX0", "/dev/dfE1", "/dev/dfWB",
        "/dev/dfSK", "/dev/dfBT", "/dev/dfLI", "SYS_init_module",
        "SYS_finit_module", "kernelsu", "ksud",
    ], "compact stage")
    markers = set(re.findall(r'\.asciz\s+"(/dev/[^"\n]+)"', shell))
    if markers != {"/dev/df", "/dev/dfm0", "/dev/dfws", "/dev/.sud"}:
        fail(f"compact stage marker set differs: {sorted(markers)}")
    ordered(shell, ["mov x8, SYS_getuid", "mov x8, SYS_gettid", "adr x1, mutex_file"],
            "uid/tid gate")
    if shell.index("adr x1, mk_m0") < shell.index("mov x8, #SYS_listen"):
        fail("dfm0 must be emitted only after listen")
    if shell.index("b libbase_hzh4_first_inst_copy") > shell.index(".org 1160, 0"):
        fail("return path must branch over the unreachable stage padding")

    native = text(JNI / "exp_hzh4.c")
    require(native, [
        "SM-G990E", "r9s", "G990EXXSOHZH4", '"16"', '"36"', "2026-08-05",
        'kHzH4Kernel[] = "5.4.242-32179049-abG990EXXSOHZH4"',
        'kHookLibrary[] = "/system/lib64/libbase.so"',
        'kHookSymbol[] = "_ZN7android4base12StringPrintfEPKcz"',
        "kExpectedHookOffset = 0x17e20", "kExpectedShellOffset = 0x2bb60",
        "kExpectedFirstInsn = 0xd104c3ff", "padded > 1168",
        "native_hzh4_preflight", "preflight_hook_staging",
        "read_vendor_content(kHzH4KoTargetBytes - 16", "patch #2 verification failed",
        "prepare_hook", "arm_hook", "trampoline remains disarmed",
        "cannot allocate the libbase restoration backup",
        "cannot preserve the original libbase staging bytes",
        "@phase native_settle_pages", "@phase native_arm_hook",
        "@phase native_hook_armed", "@phase native_dfself_broker_trigger",
        "native_daemon_ready", "@phase native_cleanup",
        "report_insmod_error", "st.st_mtime < trigger_time",
        "inline root service listening; id still unproven",
        "libbase uid/tid gate passed; mutex acquired",
        "window_abort_requested", "createOrphanProcess",
    ], "native executor")
    forbid(native, [
        "strncpy(libbase_hzh4_ko_target", "libbase_hzh4_ko_target[63]",
        "native_sud_exec", "native_fullclone", "jstring sudPath",
        "module_vermagic", "loadKsu", "ksud", "kko",
    ], "native executor")
    ordered(native, [
        "if (native_hzh4_preflight(reporter)) goto done;",
        "if (preflight_hook_staging(reporter)) goto done;",
        "if (patch_ko(reporter)) goto done;",
        'REPORTLN("@phase native_patch_libbase_hzh4")',
        'REPORTLN("@phase native_settle_pages")',
        'REPORTLN("@phase native_arm_hook")',
        'REPORTLN("@phase native_hook_armed")',
        'REPORTLN("@phase native_dfself_broker_trigger")',
    ], "native preflight/arm")
    arm = native.index('REPORTLN("@phase native_arm_hook")')
    trigger = native.index('REPORTLN("@phase native_dfself_broker_trigger")')
    if "usleep(" in native[arm:trigger]:
        fail("the armed-hook window must not contain the old settling sleep")
    if native.count("window_abort_requested(reporter)") < 5:
        fail("foreground cancellation guards are incomplete")
    marker_array = native[native.index("} markers[] = {"):native.index("int seen[", native.index("} markers[] = {"))]
    forbid(marker_array, ["dfP0", "dfH", "dfr0", "dfr1", "dfSK", "dfBT", "dfLI"],
           "compact marker polling")
    require(marker_array, ['"/dev/dfm0"', '"/dev/df"'], "compact marker polling")
    poll = native[native.index("for (int elapsed = 0; elapsed < 30000;"):]
    marker_loop = poll.index("for (size_t j")
    if "usleep(" in poll[:marker_loop]:
        fail("marker polling must run once before sleeping")

    runner = text(JAVA / "df/root/ExploitRunner.java")
    require(runner, [
        'System.loadLibrary("exp_hzh4")', "nativeRunAll(gatedReporter",
        "triggerGate.shouldStart", "VendorTarget.inventoryBackedSize",
        "VendorTarget.HZH4_PATH", "confirmRootUid", "sudShellExact",
        "RootEvidence.isZero(output)", 'new File("/dev/dfROOTED")',
        "id -u >/dev/dfOUT 2>&1&&[", "echo R>/dev/dfROOTED;echo D>/dev/dfD",
    ], "Java runner")
    forbid(runner, [
        "loadKsu", "stageAsset", "probeSud", "readSudrc", "ksud", "kko",
        "/data/adb/ksu", 'System.loadLibrary("exp")',
    ], "Java runner")
    if runner.count("traffic.start()") != 1:
        fail("property traffic must have exactly one gated start")
    identity = re.search(r'ROOT_IDENTITY_COMMAND =\s*\n?\s*"([^"]*(?:\\"[^"]*)*)"', runner)
    if not identity:
        fail("identity command is missing")
    identity_command = identity.group(1).replace('\\"', '"')
    if len(identity_command.encode("utf-8")) > 95:
        fail("identity command exceeds the 96-byte socket buffer")

    plugin = text(JAVA / "br/org/galaxyrootexplore/RootEnginePlugin.java")
    require(plugin, [
        'new File("/dev/dfm0")', 'new File("/dev/.sud")',
        "ExploitRunner.confirmRootUid(reporter)", "java_root_identity",
        "java_root_confirmed", "java_complete", "AttemptJournal",
        "interruptedPhase", "requireForeground", "RootTarget.evaluate",
    ], "Java controller")
    forbid(plugin, [
        "loadKsu", "startShizuku", "isCompatibleManagerInstalled",
        "MANAGER_VERSION", "moe.shizuku", "probeSud",
        'new File("/dev/dfr0")',
    ], "Java controller")
    ordered(plugin, [
        "ExploitRunner.confirmRootUid(reporter)",
        'ExploitRunner.checkpoint(reporter, "java_root_confirmed")',
        'ExploitRunner.checkpoint(reporter, "java_complete")',
    ], "root confirmation")

    target = text(JAVA / "br/org/galaxyrootexplore/RootTarget.java")
    require(target, [
        'MODEL = "SM-G990E"', 'CODENAME = "r9s"',
        'FIRMWARE = "G990EXXSOHZH4"',
        'KERNEL = "5.4.242-32179049-abG990EXXSOHZH4"',
        'ANDROID = "16"', '!"36".equals(clean(sdk))', 'ABI = "arm64-v8a"',
    ], "exact Java target")

    vendor = text(JAVA / "df/root/VendorTarget.java")
    require(vendor, [
        "/vendor/lib64/libstagefright_flacdec.so", "106_120L",
        "10_448L", "NATIVE_PATH_BUFFER_BYTES = 48",
    ], "vendor target")

    cmake = text(JNI / "CMakeLists.txt")
    require(cmake, [
        "add_library(exp SHARED exp.c libcxx.S elf_parser.c module_vermagic.c)",
        "add_library(exp_hzh4 SHARED exp_hzh4.c libbase_hzh4.S elf_parser.c)",
        "target_link_libraries(exp_hzh4 log)",
    ], "CMake isolation")

    journal = text(JAVA / "df/root/AttemptJournal.java")
    require(journal, [
        "hzh4-attempt.log", "appendLog", "getFD().sync()",
        "interruptedBy", "createDeviceProtectedStorageContext",
    ], "crash journal")
    gate = text(JAVA / "df/root/TriggerGate.java")
    require(gate, ['"@phase native_dfself_broker_trigger"', "consumed = true"],
            "one-shot trigger gate")

    manifest = text(JAVA.parent / "AndroidManifest.xml")
    forbid(manifest, ["RECEIVE_BOOT_COMPLETED", "BootReceiver", "USE_FULL_SCREEN_INTENT"],
           "Android manifest")

    print(f"HZH4 V12 static invariants verified with upstream {commit[:12]}.")
    print("No physical trigger, daemon, uid=0, or root success is claimed.")


if __name__ == "__main__":
    try:
        main()
    except (OSError, subprocess.SubprocessError) as error:
        fail(str(error))
