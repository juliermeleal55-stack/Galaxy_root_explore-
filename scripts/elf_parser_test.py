from __future__ import annotations

from pathlib import Path
import struct
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
JNI = ROOT / "android/app/src/main/jni"
SYMBOL = "_ZNSt3__113basic_ostreamIcNS_11char_traitsIcEEE6sentryC1ERS3_"
STAGE_SIZE = 1328


def align(value: int, alignment: int = 16) -> int:
    return (value + alignment - 1) & ~(alignment - 1)


def make_elf(path: Path, *, exec_off: int, exec_filesz: int,
             exec_vaddr: int, hook_off: int, rw_off: int,
             rw_vaddr: int | None = None, rw_size: int = 0x1000,
             cave: tuple[int, int] | None = None,
             tail_nonzero: bool = False, shoff: int | None = None,
             file_size: int | None = None) -> None:
    """Build a minimal AArch64 ELF with one exported hook symbol."""
    if rw_vaddr is None:
        rw_vaddr = rw_off
    exec_end = exec_off + exec_filesz
    if shoff is None:
        shoff = align(max(exec_end, rw_off + rw_size, 0x1000), 0x1000)
    section_count = 6
    required_size = shoff + section_count * 64
    if file_size is None:
        file_size = required_size
    data = bytearray(file_size)

    data[:16] = b"\x7fELF\x02\x01\x01" + bytes(9)
    phnum = 2
    struct.pack_into(
        "<HHIQQQIHHHHHH", data, 16,
        3, 183, 1, 0, 64, shoff, 0, 64, 56, phnum, 64,
        section_count, 3,
    )

    def program_header(index: int, flags: int, offset: int, vaddr: int,
                       size: int, alignment: int = 0x4000) -> None:
        struct.pack_into(
            "<IIQQQQQQ", data, 64 + index * 56,
            1, flags, offset, vaddr, vaddr, size, size, alignment,
        )

    program_header(0, 5, exec_off, exec_vaddr, exec_filesz)  # R + X
    program_header(1, 6, rw_off, rw_vaddr, rw_size)          # R + W

    names = b"\0.dynstr\0.dynsym\0.shstrtab\0.text\0.data.rel.ro\0"
    name_offsets = {}
    for name in (".dynstr", ".dynsym", ".shstrtab", ".text", ".data.rel.ro"):
        name_offsets[name] = names.index(name.encode())
    data[0x300:0x300 + len(names)] = names

    dynstr = b"\0" + SYMBOL.encode() + b"\0"
    data[0x500:0x500 + len(dynstr)] = dynstr
    hook_value = exec_vaddr + (hook_off - exec_off)
    struct.pack_into("<IBBHQQ", data, 0x800 + 24,
                     1, 0x12, 0, 4, hook_value, 100)

    data[exec_off:exec_end] = b"\xaa" * exec_filesz
    struct.pack_into("<I", data, hook_off, 0xA9BF7BFD)
    if cave is not None:
        cave_off, cave_len = cave
        data[cave_off:cave_off + cave_len] = bytes(cave_len)
    if tail_nonzero:
        data[exec_end] = 1

    def section_header(index: int, name: str, section_type: int, flags: int,
                       address: int, offset: int, size: int,
                       link: int = 0, alignment: int = 1,
                       entry_size: int = 0) -> None:
        struct.pack_into(
            "<IIQQQQIIQQ", data, shoff + index * 64,
            name_offsets.get(name, 0), section_type, flags, address, offset,
            size, link, 0, alignment, entry_size,
        )

    section_header(1, ".dynstr", 3, 2, 0x500, 0x500, len(dynstr))
    section_header(2, ".dynsym", 2, 2, 0x800, 0x800, 48,
                   link=1, alignment=8, entry_size=24)
    section_header(3, ".shstrtab", 3, 0, 0, 0x300, len(names))
    section_header(4, ".text", 1, 6, exec_vaddr, exec_off, exec_filesz,
                   alignment=16)
    section_header(5, ".data.rel.ro", 1, 3, rw_vaddr, rw_off, rw_size,
                   alignment=8)
    path.write_bytes(data)


class ElfParserTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.temp = tempfile.TemporaryDirectory()
        temp = Path(cls.temp.name)
        # reporter.h includes <jni.h>. A two-type stub is sufficient for the
        # host-only parser driver; the production source itself is unchanged.
        (temp / "jni.h").write_text(
            "#pragma once\ntypedef struct JNIEnv JNIEnv;\ntypedef void *jobject;\n",
            encoding="utf-8",
        )
        cls.driver = temp / "elf-parser-driver"
        subprocess.run(
            ["cc", "-std=gnu11", "-D_GNU_SOURCE", "-O2", "-Wall", "-Wextra",
             "-Werror", "-I", str(temp), "-I", str(JNI),
             "scripts/elf_parser_driver.c",
             "android/app/src/main/jni/elf_parser.c", "-o", str(cls.driver)],
            cwd=ROOT, check=True,
        )

    @classmethod
    def tearDownClass(cls) -> None:
        cls.temp.cleanup()

    def parse(self, name: str, **layout) -> subprocess.CompletedProcess:
        path = Path(self.temp.name) / name
        make_elf(path, **layout)
        before = path.read_bytes()
        result = subprocess.run(
            [str(self.driver), str(path), str(STAGE_SIZE)],
            capture_output=True, text=True,
        )
        self.assertEqual(path.read_bytes(), before, "parser must be read-only")
        return result

    def test_exact_hzh4_collision_and_missing_cave_are_rejected(self):
        result = self.parse(
            "hzh4.so", exec_off=0x778C0, exec_filesz=0x7F4C0,
            exec_vaddr=0x7B8C0, hook_off=0xA49F8,
            rw_off=0xF6D80, rw_vaddr=0xFED80, rw_size=0x6F08,
            cave=(0x779C8, 8), shoff=0xFFCA8, file_size=1_049_704,
        )
        self.assertEqual(result.returncode, 1, result.stderr)
        self.assertIn("tail-page slack (640 bytes)", result.stderr)
        self.assertIn("largest zero run=8", result.stderr)
        self.assertIn("no safe payload area", result.stderr)
        self.assertIn("payload=0x0", result.stdout)

    def test_tail_collision_is_rejected_even_when_page_slack_fits(self):
        result = self.parse(
            "overlap.so", exec_off=0x1000, exec_filesz=0x800,
            exec_vaddr=0x1000, hook_off=0x1100, rw_off=0x1800,
        )
        self.assertEqual(result.returncode, 1, result.stderr)
        self.assertIn("collides with PT_LOAD", result.stderr)
        self.assertIn("payload=0x0", result.stdout)

    def test_verified_zero_tail_padding_is_accepted(self):
        result = self.parse(
            "safe-tail.so", exec_off=0x1000, exec_filesz=0x800,
            exec_vaddr=0x1000, hook_off=0x1100, rw_off=0x2000,
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("using verified zero tail padding", result.stderr)
        self.assertIn("payload=0x1800", result.stdout)

    def test_explicit_symbol_argument_uses_the_same_read_only_parser(self):
        path = Path(self.temp.name) / "explicit-symbol.so"
        make_elf(path, exec_off=0x1000, exec_filesz=0x800,
                 exec_vaddr=0x1000, hook_off=0x1100, rw_off=0x2000)
        before = path.read_bytes()
        result = subprocess.run(
            [str(self.driver), str(path), str(STAGE_SIZE), SYMBOL],
            capture_output=True, text=True,
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(path.read_bytes(), before)

    def test_nonzero_tail_is_not_treated_as_padding(self):
        result = self.parse(
            "nonzero-tail.so", exec_off=0x1000, exec_filesz=0x800,
            exec_vaddr=0x1000, hook_off=0x1100, rw_off=0x2000,
            tail_nonzero=True,
        )
        self.assertEqual(result.returncode, 1, result.stderr)
        self.assertIn("not readable zero padding", result.stderr)
        self.assertIn("payload=0x0", result.stdout)

    def test_aligned_zero_code_cave_is_used_when_tail_does_not_fit(self):
        result = self.parse(
            "code-cave.so", exec_off=0x1000, exec_filesz=0x2000,
            exec_vaddr=0x1000, hook_off=0x1100, rw_off=0x4000,
            cave=(0x1800, 0x600),
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("using aligned executable zero cave", result.stderr)
        self.assertIn("payload=0x1800", result.stdout)


if __name__ == "__main__":
    unittest.main()
