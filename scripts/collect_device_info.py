#!/usr/bin/env python3
"""Coleta somente leitura de dados de build/kernel para o Galaxy Root Explore.

Não usa root, não lê IMEI/serial e não altera propriedades ou partições.
Requer adb no PATH e depuração USB previamente autorizada pelo usuário.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import subprocess
import sys
from typing import Callable


PROPERTIES = {
    "model": "ro.product.model",
    "codename": "ro.product.device",
    "androidRelease": "ro.build.version.release",
    "sdk": "ro.build.version.sdk",
    "securityPatch": "ro.build.version.security_patch",
    "buildId": "ro.build.id",
    "firmware": "ro.build.version.incremental",
    "buildFingerprint": "ro.build.fingerprint",
    "abi": "ro.product.cpu.abi",
}


def collect(run: Callable[..., str]) -> dict[str, str]:
    device = {field: run("shell", "getprop", prop) for field, prop in PROPERTIES.items()}

    # Alguns Samsung expõem o SoC em propriedades diferentes. A ordem é estável.
    device["soc"] = next(
        (
            value
            for prop in ("ro.soc.model", "ro.hardware.chipname", "ro.hardware", "ro.product.board")
            if (value := run("shell", "getprop", prop))
        ),
        "",
    )
    device["kernelRelease"] = run("shell", "uname", "-r")
    device["kernelVersion"] = run("shell", "cat", "/proc/version")

    flash_locked = run("shell", "getprop", "ro.boot.flash.locked").lower()
    vbmeta_state = run("shell", "getprop", "ro.boot.vbmeta.device_state").lower()
    if flash_locked == "1" or vbmeta_state == "locked":
        device["bootloader"] = "locked"
    elif flash_locked == "0" or vbmeta_state == "unlocked":
        device["bootloader"] = "unlocked"
    else:
        device["bootloader"] = "unknown"

    return {field: value.strip() for field, value in device.items()}


def adb_runner(adb: str) -> Callable[..., str]:
    def run(*args: str) -> str:
        try:
            result = subprocess.run(
                [adb, *args],
                check=False,
                capture_output=True,
                text=True,
                timeout=10,
            )
        except FileNotFoundError as error:
            raise RuntimeError(f"'{adb}' não foi encontrado. Instale o Android Platform Tools.") from error
        except subprocess.TimeoutExpired as error:
            raise RuntimeError(f"O comando adb excedeu o tempo limite: {' '.join(args)}") from error

        if result.returncode != 0:
            message = result.stderr.strip() or result.stdout.strip() or "erro desconhecido"
            raise RuntimeError(f"adb {' '.join(args)}: {message}")
        return result.stdout.strip()

    return run


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--adb", default="adb", help="Caminho do executável adb (padrão: adb)")
    parser.add_argument("--output", help="Arquivo JSON de saída; sem esta opção, imprime no terminal")
    args = parser.parse_args()

    try:
        run = adb_runner(args.adb)
        state = run("get-state")
        if state != "device":
            raise RuntimeError(f"Estado ADB inesperado: {state!r}. Autorize um único aparelho e tente novamente.")
        report = collect(run)
    except RuntimeError as error:
        print(f"Erro: {error}", file=sys.stderr)
        return 1

    output = json.dumps(report, ensure_ascii=False, indent=2) + "\n"
    if args.output:
        destination = Path(args.output).expanduser()
        destination.write_text(output, encoding="utf-8")
        print(f"Diagnóstico salvo em {destination}")
        print("Nenhum dado foi enviado. Importe o JSON na tela Diagnóstico do app.")
    else:
        print(output, end="")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
