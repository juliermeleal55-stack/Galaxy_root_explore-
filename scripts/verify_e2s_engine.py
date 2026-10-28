#!/usr/bin/env python3
"""Verify provenance and the reviewed, unvalidated SM-S926B EZIF test chain."""
from __future__ import annotations

import hashlib
import json
from pathlib import Path
import struct
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
UPSTREAM = ROOT / "third_party/dfroot-s21"
EXPECTED_COMMIT = "5770730529430497d964dba91591df279e994c81"
EXPECTED_SHA256 = {
    "third_party/dfroot-s21/app/src/main/jni/ko/dirtyfrag-android14-6.1.ko": "c9e665cfeaf956cd805eb1973865e42d6ccc2e086991af24b37901a3473953ec",
    "android/app/src/main/jni/ko/dirtyfrag-android14-6.1.ko": "c9e665cfeaf956cd805eb1973865e42d6ccc2e086991af24b37901a3473953ec",
    "android/app/src/main/assets/ksud": "3934878b5d01ab9f1dfdadbbb67505c7524090de1574719308211b26f0988f72",
    "android/app/src/main/assets/kko": "658677147636d426bce5f6acffc7d12e4c45b2964e26265d4356569f100cd1c4",
    "android/app/src/main/assets/sud": "3b6b33fbb68160b931032cbb33b1abc31e4754c1f118eadcbe019ffe0e868270",
    "android/app/src/main/assets/run.sh": "5e76bfe8ddd4b28c9ee57ac72f70c800328b12d2afcf1eb9d8ef78ac6bed54e3",
}
REMOVED_ASSETS = ("su", "busybox", "ksudrain", "ksuev", "mrun.sh", "ksudshim.sh")


def fail(message: str) -> None:
    # Keep the failure visible in both local logs and GitHub check annotations.
    annotation = (message.replace("%", "%25").replace("\r", "%0D")
                  .replace("\n", "%0A"))
    print(f"::error::{annotation}", file=sys.stderr)
    raise SystemExit(f"engine verification failed: {message}")


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def require_text(path: Path, *required: str) -> str:
    text = path.read_text(encoding="utf-8")
    for value in required:
        if value not in text:
            fail(f"{path.relative_to(ROOT)} is missing: {value}")
    return text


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

    assets = ROOT / "android/app/src/main/assets"
    for name in REMOVED_ASSETS:
        if (assets / name).exists():
            fail(f"legacy HZH4/manual-loader asset must not be packaged: {name}")
    if (ROOT / "android/app/src/main/jni/ko/dirtyfrag-android16-5.4.ko").exists():
        fail("HZH4 5.4 module must not be packaged in the E2S build")
    if (ROOT / "scripts/build_hzh4_port.py").exists():
        fail("obsolete HZH4 derivation script is still present")

    ksud = (assets / "ksud").read_bytes()
    if len(ksud) != 6_434_880:
        fail(f"official ksud size mismatch: {len(ksud)}")
    if ksud[:7] != b"\x7fELF\x02\x01\x01" or struct.unpack_from("<H", ksud, 18)[0] != 183:
        fail("ksud is not a little-endian AArch64 ELF64")
    for required in (b"/system/bin/linker64", b"32687",
                     b"android14-6.1_kernelsu.ko", b"late-load", b"allow_shell"):
        if required not in ksud:
            fail(f"ksud 32687 provenance/feature marker missing: {required!r}")

    module = (assets / "kko").read_bytes()
    if len(module) != 427_008:
        fail(f"official android14-6.1 module size mismatch: {len(module)}")
    if module[:7] != b"\x7fELF\x02\x01\x01" or struct.unpack_from("<H", module, 18)[0] != 183:
        fail("kko is not a little-endian AArch64 ELF64")
    for required in (b"allow_shell",):
        if required not in module:
            fail(f"official module provenance/feature marker missing: {required!r}")

    loader = require_text(assets / "e2s-load.sh",
        '"$K" insmod "$M" allow_shell=1', '"$K" debug info',
        "^version: 32687$", "^uapi_version: 5$", "^lkm: true$",
        '"$K" install', '"$K" post-fs-data', '"$K" services',
        '"$K" boot-completed', "/dev/dfKsuRc", 'echo 0 > "$RC_FILE"')
    if "late-load" in loader or "/data/adb/ksu/bin/ksud" in loader:
        fail("daemonizing late-load or legacy daemon path remains in synchronous loader")
    deploy = require_text(assets / "deploy.sh", "S=${0%/*}",
        'cp "$S/ksud" /data/adb/ksud', 'cp "$S/kko" /dev/k.ko',
        'cp "$S/e2s-load.sh" "$D/e2s-load.sh"',
        'rm -f "$D/bin/ksud" /data/adb/ksud /dev/k.ko')
    for forbidden in ("mrun", "ksudshim", "ksudrain", "/bin/su", "busybox"):
        if forbidden in deploy:
            fail(f"legacy userspace deployment remains in deploy.sh: {forbidden}")

    upstream_jni = UPSTREAM / "app/src/main/jni"
    local_jni = ROOT / "android/app/src/main/jni"
    adapted = {"exp.c", "CMakeLists.txt", "splicehelper", "elf_parser.c"}
    for source in upstream_jni.rglob("*"):
        if not source.is_file() or source.name in adapted:
            continue
        relative = source.relative_to(upstream_jni)
        local = local_jni / relative
        if not local.is_file() or local.read_bytes() != source.read_bytes():
            fail(f"unreviewed native source drift in {relative}")

    native = require_text(local_jni / "exp.c",
        "dirtyfrag_ko_14_6_1_start", "{14, 6,  1, dirtyfrag_ko_14_6_1_start",
        "native_ezif_preflight", "SM-S926B", "e2s", "S926BXXUHEZIF",
        '"17"', '"37"', "6.1.162-android14-11", "df_rewrite_module_vermagic",
        "kEzifKoTargetBytes = 10448", "read_vendor_content(kEzifKoTargetBytes - 16",
        "patch #2 verification failed", "verified = 1", "preflight_hook_staging",
        "refusing the first file patch")
    if "dirtyfrag_ko_16_5_4" in native or "kHzH4" in native:
        fail("native HZH4 selection remains in the E2S build")
    require_text(local_jni / "elf_parser.c",
        "tail_range_is_free", "find_payload_area", "collides with PT_LOAD",
        "not readable zero padding", "largest zero run", "shellcode_size")
    if not (ROOT / "scripts/elf_parser_test.py").is_file():
        fail("ELF staging regression tests are missing")
    if native.find("if (preflight_hook_staging(reporter))") > native.find("if (patch_ko(reporter))"):
        fail("read-only hook staging preflight must happen before patch_ko")
    if native.find("native_ezif_preflight(&target_kernel") > native.find("patch #1 (crash_dump64"):
        fail("native EZIF preflight must happen before the first patch")
    require_text(local_jni / "CMakeLists.txt", "module_vermagic.c")
    rewrite = require_text(local_jni / "module_vermagic.c",
        "__versions", ".modinfo", "vermagic=", "derived_modinfo->sh_offset",
        "derived_modinfo->sh_size", "module has symbol CRC entries; rewrite refused")
    if "df_rewrite_module_vermagic" not in rewrite:
        fail("runtime metadata adapter is missing")

    runner = require_text(ROOT / "android/app/src/main/java/df/root/ExploitRunner.java",
        "RootSession.foreground", "ctx.getPackageName()", "VendorTarget.requiredTargetSize",
        "VendorTarget.EZIF_PATH", "confirmRootUid", '"id -u"',
        "RootEvidence.isZero(loaderResult)", "e2s-load.sh")
    for forbidden in ("insmod /dev/k.ko", "nokprobe=1", "nopolicy=1", "dpolicy_inject=1",
                      "mrun.sh"):
        if forbidden in runner:
            fail(f"legacy direct-loader path remains in runner: {forbidden}")
    require_text(ROOT / "android/app/src/main/java/df/root/VendorTarget.java",
        "/vendor/lib64/libstagefright_flacdec.so", "10_448L", "No complete EZIF vendor inventory")
    require_text(ROOT / "android/app/src/main/java/df/root/RootEvidence.java", '"0".equals(value.trim())')

    target = require_text(ROOT / "android/app/src/main/java/br/org/galaxyrootexplore/RootTarget.java",
        "SM-S926B", "e2s", "S926BXXUHEZIF", "6.1.162-android14-11",
        'SDK = "37"', "MANAGER_VERSION = 32687L", 'release.startsWith(KERNEL + "-")')
    plugin = require_text(ROOT / "android/app/src/main/java/br/org/galaxyrootexplore/RootEnginePlugin.java",
        "KernelInfo.release()", "versionCode 32687", "RootSession.rootUidConfirmed = true",
        "RootSession.kernelSuConfirmed = true", "RootLogStore.start", "getSavedLog",
        "return RootSession.kernelSuConfirmed;")
    if "alreadyActive" in plugin:
        fail("start must not return an already-active success without a fresh root probe")
    require_text(ROOT / "android/app/src/main/java/df/root/RootSession.java",
        "rootUidConfirmed", "kernelSuConfirmed")
    if plugin.count("ExploitRunner.confirmRootUid(reporter)") < 2:
        fail("real id -u evidence is required before and after the synchronous loader")
    if "if (!isKernelSuLoaded()) throw" in plugin:
        fail("proc/modules visibility must not override validated loader and debug-info evidence")
    require_text(ROOT / "android/app/src/main/java/br/org/galaxyrootexplore/RootLogStore.java",
        "s24-ezif-root.log", "MAX_BYTES")

    kernel_info = require_text(ROOT / "android/app/src/main/java/br/org/galaxyrootexplore/KernelInfo.java",
        'System.getProperty("os.version")', "/proc/sys/kernel/osrelease", "/system/bin/uname")
    activity = require_text(ROOT / "android/app/src/main/java/br/org/galaxyrootexplore/MainActivity.java",
        "super.onCreate(savedInstanceState);")
    bridge_init = activity.find("super.onCreate(savedInstanceState);")
    for plugin_name in ("DeviceInfoPlugin", "RootEnginePlugin"):
        registration = activity.find(f"registerPlugin({plugin_name}.class);")
        if registration < 0 or registration > bridge_init:
            fail(f"{plugin_name} must be registered before super.onCreate")
    manifest = require_text(ROOT / "android/app/src/main/AndroidManifest.xml",
        'android:name="me.weishu.kernelsu"')
    for forbidden in ("RECEIVE_BOOT_COMPLETED", "BootReceiver", "USE_FULL_SCREEN_INTENT", "Shizuku"):
        if forbidden in manifest:
            fail(f"background/autoboot or unrequested capability is present: {forbidden}")

    require_text(ROOT / "src/plugins/rootEngine.ts",
        "getSavedLog()", "https://github.com/diabl0w/KernelSU/releases/tag/samsung-v2.2")
    require_text(ROOT / "src/pages/OneClickRootPage.tsx",
        "0.3.3-s24.1", "Galaxy S24+", "E2S/EZIF", "By:Julier", "getSavedLog")
    package = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    if package["version"] != "0.3.3-s24.1":
        fail("package version is not the separate S24 test")
    require_text(ROOT / "android/app/build.gradle", "versionCode 15", 'versionName "0.3.3-s24.1"')

    print(f"SM-S926B EZIF engine verified: upstream {commit[:12]}, official ksud/module 32687 / UAPI 5 line")
    print("df_self remains byte-identical to upstream; only runtime .modinfo adaptation is enabled.")
    print("KernelSU uses synchronous ksud insmod plus debug-info and install/stages; HZH4 assets are absent.")
    print("No physical EZIF compatibility or root success is claimed by this verification.")


if __name__ == "__main__":
    try:
        main()
    except (OSError, subprocess.SubprocessError, KeyError, ValueError) as error:
        fail(str(error))
