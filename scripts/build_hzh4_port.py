#!/usr/bin/env python3
"""Derive the experimental HZH4 modules from the reviewed S21 5.4 build.

The S21 df_self resolver is device-agnostic at runtime and both input modules
have an empty __versions section. This transformation changes only the exact
kernel release in vermagic. It does not claim hardware validation or modify
any address, instruction, symbol, or structure.
"""
from __future__ import annotations

import argparse
import hashlib
from pathlib import Path
import struct

ROOT = Path(__file__).resolve().parents[1]
UPSTREAM = ROOT / "third_party" / "dfroot-s21"
SOURCE_RELEASE = b"5.4.242-30958140-abG991BXXSJHZC2"
TARGET_RELEASE = b"5.4.242-32179049-abG990EXXSOHZH4"
EXPECTED_SOURCE_SHA256 = {
    UPSTREAM / "app/src/main/jni/ko/dirtyfrag-android15-5.4.ko":
        "3f147c583e18cf34f01b6abf0bb197f817ab143ac27c7f2351124d503950e592",
    UPSTREAM / "app/src/main/assets/kko":
        "46782efadf428a7a667b94da37c15a17b81ab5809add8af1ba1d8b3fa260826b",
}
OUTPUTS = {
    UPSTREAM / "app/src/main/jni/ko/dirtyfrag-android15-5.4.ko":
        ROOT / "android/app/src/main/jni/ko/dirtyfrag-android16-5.4.ko",
    UPSTREAM / "app/src/main/assets/kko":
        ROOT / "android/app/src/main/assets/kko",
}


def digest(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def assert_empty_modversions(source: bytes, path: Path) -> None:
    """Require an AArch64 ELF64 whose __versions section has no CRC entries."""
    if len(source) < 64 or source[:7] != b"\x7fELF\x02\x01\x01":
        raise SystemExit(f"not a little-endian ELF64 module: {path}")
    if struct.unpack_from("<H", source, 18)[0] != 183:
        raise SystemExit(f"not an AArch64 module: {path}")
    section_offset = struct.unpack_from("<Q", source, 40)[0]
    entry_size, count, names_index = struct.unpack_from("<HHH", source, 58)
    if not entry_size or not count or names_index >= count:
        raise SystemExit(f"invalid ELF section table: {path}")
    headers = []
    for index in range(count):
        offset = section_offset + index * entry_size
        if offset + 64 > len(source):
            raise SystemExit(f"truncated ELF section table: {path}")
        headers.append(struct.unpack_from("<IIQQQQIIQQ", source, offset))
    names_header = headers[names_index]
    names = source[names_header[4]:names_header[4] + names_header[5]]
    versions = None
    for header in headers:
        name_start = header[0]
        name_end = names.find(b"\0", name_start)
        if name_end < 0:
            continue
        if names[name_start:name_end] == b"__versions":
            versions = header
            break
    if versions is None or versions[5] != 0:
        raise SystemExit(f"module has symbol CRC entries; binary derivation refused: {path}")


def derive(source: bytes, path: Path) -> bytes:
    actual = digest(source)
    expected = EXPECTED_SOURCE_SHA256[path]
    if actual != expected:
        raise SystemExit(f"source hash mismatch for {path}: {actual}")
    assert_empty_modversions(source, path)
    if len(SOURCE_RELEASE) != len(TARGET_RELEASE):
        raise SystemExit("vermagic lengths differ; refusing an ELF-shifting edit")
    occurrences = source.count(SOURCE_RELEASE)
    if occurrences != 1:
        raise SystemExit(f"expected one vermagic in {path}, found {occurrences}")
    start = source.index(SOURCE_RELEASE)
    if source[start - 9:start] != b"vermagic=":
        raise SystemExit(f"release found outside vermagic in {path}")
    end = start + len(SOURCE_RELEASE)
    output = source[:start] + TARGET_RELEASE + source[end:]
    if len(output) != len(source):
        raise SystemExit("derived module size changed unexpectedly")
    if output[:start] != source[:start] or output[end:] != source[end:]:
        raise SystemExit("bytes outside vermagic changed")
    if output.count(TARGET_RELEASE) != 1 or SOURCE_RELEASE in output:
        raise SystemExit("target vermagic verification failed")
    return output


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="verify outputs without writing")
    args = parser.parse_args()
    for source_path, output_path in OUTPUTS.items():
        expected_output = derive(source_path.read_bytes(), source_path)
        if args.check:
            if not output_path.is_file():
                raise SystemExit(f"missing derived module: {output_path}")
            actual_output = output_path.read_bytes()
            if actual_output != expected_output:
                raise SystemExit(
                    f"derived module differs from reviewed transformation: {output_path}\n"
                    f"expected sha256={digest(expected_output)}\n"
                    f"actual   sha256={digest(actual_output)}"
                )
        else:
            output_path.parent.mkdir(parents=True, exist_ok=True)
            output_path.write_bytes(expected_output)
        print(f"{output_path.relative_to(ROOT)} sha256={digest(expected_output)}")


if __name__ == "__main__":
    main()
