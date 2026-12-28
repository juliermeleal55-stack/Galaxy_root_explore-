#!/usr/bin/env python3
"""Coleta somente leitura de evidência de panic/reboot do Galaxy S21 FE.

Não usa root, não altera propriedades nem partições e não envia dados.
O app (untrusted_app) normalmente não consegue ler pstore/last_kmsg por SELinux;
este coletor via ADB é o caminho confiável para confirmar a causa do reboot.

Uso:
    python3 scripts/collect_panic.py --output-dir out/panic
"""

from __future__ import annotations

import argparse
from pathlib import Path
import subprocess
import sys
import time


# Fontes conhecidas de pânico no kernel. A listagem de /sys/fs/pstore é tentada
# primeiro porque o nome exato do segmento varia entre builds; os mais comuns
# são console-ramoops-0 e dmesg-ramoops-0.
PSSTORE_DIR = "/sys/fs/pstore"
KNOWN_PATHS = (
    "/proc/last_kmsg",
    "/data/vendor/logkmsg/last_kmsg",
    "/data/logkmsg/last_kmsg",
)


def adb_runner(adb: str):
    def run(*args: str, timeout: int = 15) -> subprocess.CompletedProcess:
        try:
            return subprocess.run(
                [adb, *args],
                check=False,
                capture_output=True,
                text=True,
                timeout=timeout,
            )
        except FileNotFoundError as error:
            raise RuntimeError(f"'{adb}' não foi encontrado. Instale o Android Platform Tools.") from error
        except subprocess.TimeoutExpired as error:
            raise RuntimeError(f"adb {' '.join(args)} excedeu o tempo limite.") from error

    return run


def list_pstore(run) -> list[str]:
    result = run("shell", "ls", "-1", PSSTORE_DIR)
    if result.returncode != 0:
        return []
    return [
        line.strip()
        for line in result.stdout.splitlines()
        if line.strip() and line.strip() not in (".", "..")
    ]


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--adb", default="adb", help="Caminho do executável adb (padrão: adb)")
    parser.add_argument("--output-dir", default=None, help="Diretório de saída (padrão: out/panic-<timestamp>)")
    args = parser.parse_args()

    run = adb_runner(args.adb)
    try:
        state = run("get-state").stdout.strip()
        if state != "device":
            raise RuntimeError(f"Estado ADB inesperado: {state!r}. Autorize um único aparelho e tente novamente.")
    except RuntimeError as error:
        print(f"Erro: {error}", file=sys.stderr)
        return 1

    stamp = time.strftime("%Y%m%d_%H%M%S")
    output_dir = Path(args.output_dir).expanduser() if args.output_dir else Path(f"out/panic-{stamp}")
    output_dir.mkdir(parents=True, exist_ok=True)

    targets: list[str] = []
    for entry in list_pstore(run):
        targets.append(f"{PSSTORE_DIR}/{entry}")
    targets.extend(KNOWN_PATHS)

    collected = 0
    for path in targets:
        result = run("shell", "cat", path, timeout=20)
        if result.returncode != 0 or not result.stdout.strip():
            continue
        name = path.strip("/").replace("/", "_")
        destination = output_dir / name
        destination.write_text(result.stdout, encoding="utf-8", errors="replace")
        collected += 1
        print(f"coletado: {path} ({len(result.stdout)}B) -> {destination}")

    # Contexto adicional, útil para comparar com o journal do app.
    for label, command in (
        ("proc_version", ("shell", "cat", "/proc/version")),
        ("dmesg", ("shell", "dmesg")),
        ("date", ("shell", "date")),
    ):
        result = run(*command, timeout=20)
        if result.returncode == 0 and result.stdout.strip():
            (output_dir / label.txt).write_text(result.stdout, encoding="utf-8", errors="replace")

    if collected == 0:
        print(
            "Nenhuma evidência legível. O SELinux pode negar a leitura sem root; "
            "tentar `adb bugreport` e procurar por pstore/ramoops/lastkmsg.",
            file=sys.stderr,
        )
        return 2

    print(f"Evidências salvas em {output_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
