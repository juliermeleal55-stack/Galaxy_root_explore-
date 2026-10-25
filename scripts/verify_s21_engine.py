#!/usr/bin/env python3
"""Verify provenance and local-only integration changes for the S21 FE engine."""
from __future__ import annotations

import hashlib
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
UPSTREAM = ROOT / "third_party" / "dfroot-s21"
EXPECTED_COMMIT = "5770730529430497d964dba91591df279e994c81"
EXPECTED_SHA256 = {
    "android/app/src/main/assets/kko": "46782efadf428a7a667b94da37c15a17b81ab5809add8af1ba1d8b3fa260826b",
    "android/app/src/main/assets/ksud": "809db16fb040e4c68db45fe596260dbaebfc1b64eccf377861edfaf8799cad9e",
    "android/app/src/main/assets/sud": "3b6b33fbb68160b931032cbb33b1abc31e4754c1f118eadcbe019ffe0e868270",
    "android/app/src/main/assets/busybox": "c629fce4b0dd3ba9775f851d0941e74582115f423258d3a79800f2bd11d30f5c",
    "third_party/dfroot-s21/app/src/main/jni/ko/dirtyfrag-android15-5.4.ko": "3f147c583e18cf34f01b6abf0bb197f817ab143ac27c7f2351124d503950e592",
}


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
        elif local.read_bytes() != source.read_bytes():
            fail(f"unreviewed binary/script drift in {source.name}")

    runner = (ROOT / "android/app/src/main/java/df/root/ExploitRunner.java").read_text(encoding="utf-8")
    if "/data/user_de/0/df.root" in runner or "MainActivity.foreground" in runner:
        fail("runner contains a hardcoded package path or wrong foreground guard")
    if "RootSession.foreground" not in runner or "ctx.getPackageName()" not in runner:
        fail("runner integration guards are missing")

    manifest = (ROOT / "android/app/src/main/AndroidManifest.xml").read_text(encoding="utf-8")
    for forbidden in ("RECEIVE_BOOT_COMPLETED", "BootReceiver", "USE_FULL_SCREEN_INTENT"):
        if forbidden in manifest:
            fail(f"background/autoboot capability is not allowed: {forbidden}")

    print(f"S21 FE engine verified: upstream {commit[:12]}, {len(EXPECTED_SHA256)} critical hashes")
    print("Packaged assets match upstream; only reviewed deploy.sh path adaptation differs.")
    print("No autoboot receiver or hidden root entry point detected.")


if __name__ == "__main__":
    try:
        main()
    except (OSError, subprocess.SubprocessError) as error:
        fail(str(error))
