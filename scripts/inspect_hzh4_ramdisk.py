#!/usr/bin/env python3
"""Read-only HZH4 boot-ramdisk and AArch64 ELF staging inventory."""
from __future__ import annotations

import os
from pathlib import Path
import re
import struct
import subprocess
import sys

PAGE_SIZE = 4096
STAGE_SIZE = 1328


def align(value: int, page: int) -> int:
    return (value + page - 1) & ~(page - 1)


def extract_boot(source: Path, destination: Path) -> None:
    data = source.read_bytes()
    if data[:8] != b"ANDROID!":
        raise SystemExit("not an Android boot image")
    version = struct.unpack_from("<I", data, 40)[0]
    if version >= 3:
        kernel_size, ramdisk_size = struct.unpack_from("<II", data, 8)
        page = PAGE_SIZE
    else:
        kernel_size = struct.unpack_from("<I", data, 8)[0]
        ramdisk_size = struct.unpack_from("<I", data, 16)[0]
        page = struct.unpack_from("<I", data, 36)[0]
    if page < 1024 or page > 65536 or page & (page - 1):
        raise SystemExit(f"invalid boot page size: {page}")
    ramdisk_offset = page + align(kernel_size, page)
    if not ramdisk_size or ramdisk_offset + ramdisk_size > len(data):
        raise SystemExit("invalid boot ramdisk bounds")
    destination.write_bytes(data[ramdisk_offset:ramdisk_offset + ramdisk_size])
    print(f"boot_bytes={len(data)} header_version={version} page_size={page}")
    print(f"kernel_size={kernel_size} ramdisk_size={ramdisk_size} ramdisk_offset={ramdisk_offset}")
    print(f"ramdisk_output={destination}")


def elf_inventory(path: Path, relative: str) -> list[str]:
    data = path.read_bytes()
    if len(data) < 64 or data[:7] != b"\x7fELF\x02\x01\x01":
        return []
    machine = struct.unpack_from("<H", data, 18)[0]
    if machine != 183:
        return []
    phoff = struct.unpack_from("<Q", data, 32)[0]
    phentsize, phnum = struct.unpack_from("<HH", data, 54)
    if phentsize != 56 or phoff + phnum * phentsize > len(data):
        return [f"ELF {relative}: invalid program-header bounds"]

    headers = []
    for index in range(phnum):
        headers.append(struct.unpack_from("<IIQQQQQQ", data, phoff + index * 56))
    executable = [header for header in headers if header[0] == 1 and header[1] & 1]
    lines = [f"ELF {relative} bytes={len(data)}"]
    try:
        dynamic = subprocess.run(
            ["readelf", "-dW", str(path)], capture_output=True, text=True, check=False
        ).stdout
        needed = [line.strip() for line in dynamic.splitlines() if "NEEDED" in line]
    except OSError:
        needed = []
    for line in needed:
        lines.append(f"  {line}")
    if not executable:
        lines.append("  no executable PT_LOAD")
        return lines

    for header in executable:
        _, _, offset, vaddr, _, filesz, _, _ = header
        tail = offset + filesz
        stage_end = tail + STAGE_SIZE
        slack = PAGE_SIZE - (tail % PAGE_SIZE) if tail % PAGE_SIZE else 0
        collisions = []
        for other in headers:
            if other is header or other[0] != 1 or not other[5]:
                continue
            other_end = other[2] + other[5]
            if tail < other_end and other[2] < stage_end:
                collisions.append(f"PT_LOAD@0x{other[2]:x}")
        content = data[offset:offset + filesz]
        runs = [(match.start() + offset, len(match.group()))
                for match in re.finditer(b"\0+", content)]
        max_start, max_len = max(runs, key=lambda item: item[1], default=(0, 0))
        caves = []
        for start, length in runs:
            aligned = align(start, 16)
            end = start + length
            if end >= aligned and end - aligned >= STAGE_SIZE:
                caves.append(aligned)
        lines.append(
            f"  exec_off=0x{offset:x} exec_vaddr=0x{vaddr:x} "
            f"exec_filesz=0x{filesz:x} tail=0x{tail:x}"
        )
        lines.append(
            f"  stage={STAGE_SIZE} slack={slack} tail_collisions={','.join(collisions) or 'none'} "
            f"max_zero={max_len}@0x{max_start:x} "
            f"aligned_caves={','.join(hex(value) for value in caves) or 'none'}"
        )
    return lines


def scan(root: Path) -> None:
    for directory, _, files in os.walk(root, followlinks=False):
        for name in sorted(files):
            path = Path(directory) / name
            if path.is_symlink() or not path.is_file():
                continue
            relative = str(path.relative_to(root))
            try:
                for line in elf_inventory(path, relative):
                    print(line)
            except (OSError, struct.error, ValueError) as error:
                print(f"ELF {relative}: inspection error: {error}")


def main() -> None:
    usage = f"usage: {sys.argv[0]} extract BOOT RAMDISK | scan ROOT"
    if len(sys.argv) == 4 and sys.argv[1] == "extract":
        extract_boot(Path(sys.argv[2]), Path(sys.argv[3]))
    elif len(sys.argv) == 3 and sys.argv[1] == "scan":
        scan(Path(sys.argv[2]))
    else:
        raise SystemExit(usage)


if __name__ == "__main__":
    main()
