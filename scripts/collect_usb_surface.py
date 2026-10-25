#!/usr/bin/env python3
"""Inventário ADB autorizado e somente leitura da superfície de serviços.

Não usa adb root, su, setprop, pm grant, chamadas a serviços ou escritas.
Requer um único aparelho autorizado e depuração USB previamente habilitada.
"""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
import re
import sys
from typing import Callable

from collect_device_info import adb_runner, collect


SERVICE_PATTERN = re.compile(r"^\s*\d+\s+([^:\s]+):\s*\[(.*)]\s*$")
COLLECTION_POLICY = [
    "adb get-state",
    "adb shell getprop <allowlist>",
    "adb shell uname -r",
    "adb shell cat /proc/version",
    "adb shell id",
    "adb shell getenforce",
    "adb shell service list",
]


def parse_service_list(output: str) -> list[dict[str, str]]:
    services: list[dict[str, str]] = []
    seen: set[tuple[str, str]] = set()
    for line in output.splitlines():
        match = SERVICE_PATTERN.match(line)
        if not match:
            continue
        name = match.group(1).strip()[:512]
        interface_name = match.group(2).strip()[:1024]
        key = (name, interface_name)
        if name and key not in seen:
            services.append({"name": name, "interfaceName": interface_name})
            seen.add(key)
    return services


def collect_surface(run: Callable[..., str]) -> dict[str, object]:
    return {
        "schema": "galaxy-root-explore/usb-surface-v1",
        "createdAt": datetime.now(timezone.utc).isoformat(),
        "source": "adb-readonly",
        "device": collect(run),
        "environment": {
            "identity": run("shell", "id"),
            "selinux": run("shell", "getenforce"),
            "debuggable": run("shell", "getprop", "ro.debuggable"),
            "secure": run("shell", "getprop", "ro.secure"),
        },
        "services": parse_service_list(run("shell", "service", "list")),
        "collectionPolicy": COLLECTION_POLICY,
        "notice": "Inventário autorizado e somente leitura. Um serviço listado não é necessariamente oculto, acessível ou vulnerável.",
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--adb", default="adb", help="Caminho do executável adb")
    parser.add_argument("--output", help="Arquivo JSON de saída; sem esta opção, imprime no terminal")
    args = parser.parse_args()

    try:
        run = adb_runner(args.adb)
        state = run("get-state")
        if state != "device":
            raise RuntimeError(f"Estado ADB inesperado: {state!r}. Autorize um único aparelho.")
        report = collect_surface(run)
    except RuntimeError as error:
        print(f"Erro: {error}", file=sys.stderr)
        return 1

    output = json.dumps(report, ensure_ascii=False, indent=2) + "\n"
    if args.output:
        destination = Path(args.output).expanduser()
        destination.write_text(output, encoding="utf-8")
        print(f"Superfície ADB salva em {destination}")
        print(f"{len(report['services'])} serviços listados. Nenhum serviço foi invocado.")
    else:
        print(output, end="")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
