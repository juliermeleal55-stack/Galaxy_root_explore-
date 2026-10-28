#!/usr/bin/env python3
"""Cross-reference HZH4 init imports with read-only hook-staging validation."""
from __future__ import annotations

import hashlib
from pathlib import Path
import subprocess
import sys

STAGE_SIZE = "1328"


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def symbols(path: Path) -> set[tuple[str, str, str]]:
    result = subprocess.run(
        ["readelf", "-WsW", str(path)], capture_output=True, text=True, check=True
    )
    found = set()
    for line in result.stdout.splitlines():
        fields = line.strip().split(None, 7)
        if len(fields) != 8 or not fields[0].rstrip(":").isdigit():
            continue
        value, kind, index, name = fields[1], fields[3], fields[6], fields[7]
        # readelf renders symbol versions; they are not part of the ELF string.
        name = name.split("@", 1)[0]
        if kind == "FUNC" and name:
            found.add((index, name, value))
    return found


def main() -> None:
    if len(sys.argv) != 3:
        raise SystemExit(f"usage: {sys.argv[0]} SYSTEM_ROOT ELF_PARSER_DRIVER")
    root = Path(sys.argv[1])
    driver = Path(sys.argv[2])
    init = root / "bin/init"
    files = sorted(path for path in root.rglob("*") if path.is_file())
    before = {path: digest(path) for path in files}
    undefined = {name for index, name, _ in symbols(init) if index == "UND"}
    total = 0

    for library in sorted((root / "lib64").glob("*.so")):
        defined = {
            (name, value) for index, name, value in symbols(library)
            if index != "UND" and int(value, 16) != 0 and name in undefined
        }
        sizes = [STAGE_SIZE]
        if library.name == "libbase.so":
            sizes += ["1184", "1168"]
        valid = {size: 0 for size in sizes}
        for name, _ in sorted(defined):
            for size in sizes:
                result = subprocess.run(
                    [str(driver), str(library), size, name],
                    capture_output=True, text=True,
                )
                if result.returncode == 64:
                    raise SystemExit("candidate driver rejected its arguments")
                if result.returncode != 0:
                    continue
                staging = "tail" if "verified zero tail padding" in result.stderr else "cave"
                measurements = result.stdout.strip().replace("\n", " ")
                print(f"CANDIDATE {library.name} {staging} stage={size} {name} {measurements}")
                valid[size] += 1
                total += 1
        counts = " ".join(f"valid_{size}={valid[size]}" for size in sizes)
        print(f"LIBRARY {library.name} imported_definitions={len(defined)} {counts}")

    for path, expected in before.items():
        if digest(path) != expected:
            raise SystemExit(f"read-only inspection modified {path}")
    print(f"TOTAL valid_candidates={total}")
    print("READ_ONLY_HASH_CHECK PASS")


if __name__ == "__main__":
    main()
