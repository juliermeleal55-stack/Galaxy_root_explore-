#!/usr/bin/env python3
"""Fetch the official Samsung KernelSU 32687 E2S userspace/module pair.

Both release assets come from the same samsung-v2.2 tag. Publisher-provided
sizes and SHA-256 digests are pinned; redirects, truncation or changed content
fail closed before Android packaging.
"""
from __future__ import annotations

import hashlib
from pathlib import Path
import urllib.error
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "android/app/src/main/assets"
BASE = "https://github.com/diabl0w/KernelSU/releases/download/samsung-v2.2"
ARTIFACTS = {
    "ksud": ("ksud-aarch64-linux-android", 6_434_880,
             "3934878b5d01ab9f1dfdadbbb67505c7524090de1574719308211b26f0988f72"),
    "kko": ("lkm-aarch64-android14-6.1_kernelsu.ko", 427_008,
            "658677147636d426bce5f6acffc7d12e4c45b2964e26265d4356569f100cd1c4"),
}


def validated(name: str, data: bytes, expected_bytes: int, expected_sha256: str) -> bytes:
    if len(data) != expected_bytes:
        raise SystemExit(f"{name} size mismatch: expected {expected_bytes}, got {len(data)}")
    actual = hashlib.sha256(data).hexdigest()
    if actual != expected_sha256:
        raise SystemExit(f"{name} SHA-256 mismatch: expected {expected_sha256}, got {actual}")
    return data


def download(remote: str, expected_bytes: int) -> bytes:
    request = urllib.request.Request(f"{BASE}/{remote}", headers={"User-Agent": "galaxy-root-e2s-build"})
    with urllib.request.urlopen(request, timeout=120) as response:
        return response.read(expected_bytes + 1)


def main() -> None:
    downloaded = {}
    for name, (remote, size, digest) in ARTIFACTS.items():
        downloaded[name] = validated(name, download(remote, size), size, digest)
    ASSETS.mkdir(parents=True, exist_ok=True)
    for name, data in downloaded.items():
        output = ASSETS / name
        temporary = output.with_suffix(".tmp")
        temporary.write_bytes(data)
        temporary.replace(output)
        print(f"official samsung-v2.2 {name} verified: {len(data)} bytes sha256={ARTIFACTS[name][2]}")


if __name__ == "__main__":
    try:
        main()
    except (OSError, urllib.error.URLError) as error:
        raise SystemExit(f"unable to fetch official E2S KernelSU pair: {error}")
