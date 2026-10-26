from __future__ import annotations

import hashlib
from pathlib import Path
import struct
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
JNI = ROOT / "android/app/src/main/jni"
SOURCE = JNI / "ko/dirtyfrag-android14-6.1.ko"
SOURCE_SHA256 = "c9e665cfeaf956cd805eb1973865e42d6ccc2e086991af24b37901a3473953ec"
TEST_RELEASE = "6.1.162-android14-11-gTEST-abS926BXXUHEZIF"


def elf_sections(data: bytes):
    assert data[:7] == b"\x7fELF\x02\x01\x01"
    table = struct.unpack_from("<Q", data, 40)[0]
    entry_size, count, names_index = struct.unpack_from("<HHH", data, 58)
    headers = [struct.unpack_from("<IIQQQQIIQQ", data, table + i * entry_size) for i in range(count)]
    names_header = headers[names_index]
    names = data[names_header[4]:names_header[4] + names_header[5]]
    result = {}
    for index, header in enumerate(headers):
        end = names.find(b"\0", header[0])
        name = names[header[0]:end].decode("ascii")
        content = b"" if header[1] == 8 else data[header[4]:header[4] + header[5]]
        result[name] = (index, header, content)
    return table, entry_size, headers, result


class ModuleVermagicTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        cls.driver = Path(cls.temp.name) / "module-vermagic-driver"
        subprocess.run(
            ["cc", "-std=c11", "-O2", "-Wall", "-Wextra", "-Werror",
             "-I", str(JNI), "scripts/module_vermagic_driver.c",
             "android/app/src/main/jni/module_vermagic.c", "-o", str(cls.driver)],
            cwd=ROOT, check=True,
        )

    @classmethod
    def tearDownClass(cls):
        cls.temp.cleanup()

    def derive(self, source: Path, output: Path, release: str = TEST_RELEASE):
        return subprocess.run([str(self.driver), str(source), release, str(output)],
                              capture_output=True, text=True)

    def test_runtime_rewrite_changes_only_modinfo(self):
        self.assertEqual(hashlib.sha256(SOURCE.read_bytes()).hexdigest(), SOURCE_SHA256)
        output = Path(self.temp.name) / "derived.ko"
        result = self.derive(SOURCE, output)
        self.assertEqual(result.returncode, 0, result.stderr)
        source = SOURCE.read_bytes()
        derived = output.read_bytes()
        self.assertGreater(len(derived), len(source))
        source_table, source_entry, source_headers, source_sections = elf_sections(source)
        derived_table, derived_entry, derived_headers, derived_sections = elf_sections(derived)
        self.assertEqual(source_table, derived_table)
        self.assertEqual(source_entry, derived_entry)
        self.assertEqual(len(source_headers), len(derived_headers))
        self.assertEqual(source[:64], derived[:64])
        modinfo_index = source_sections[".modinfo"][0]
        for index, (before, after) in enumerate(zip(source_headers, derived_headers)):
            if index == modinfo_index:
                self.assertEqual(before[:4] + before[6:], after[:4] + after[6:])
            else:
                self.assertEqual(before, after)
        for name, (_, _, content) in source_sections.items():
            if name != ".modinfo":
                self.assertEqual(derived_sections[name][2], content, name)
        self.assertEqual(source_sections["__versions"][2], b"")
        entries = [entry for entry in derived_sections[".modinfo"][2].split(b"\0") if entry]
        vermagic = [entry for entry in entries if entry.startswith(b"vermagic=")]
        self.assertEqual(vermagic, [f"vermagic={TEST_RELEASE}".encode()])
        self.assertIn(b"name=dirtyfrag", entries)

    def test_rewrite_is_reproducible(self):
        first = Path(self.temp.name) / "first.ko"
        second = Path(self.temp.name) / "second.ko"
        self.assertEqual(self.derive(SOURCE, first).returncode, 0)
        self.assertEqual(self.derive(SOURCE, second).returncode, 0)
        self.assertEqual(first.read_bytes(), second.read_bytes())

    def test_non_elf_and_invalid_release_are_rejected(self):
        invalid = Path(self.temp.name) / "invalid.ko"
        invalid.write_bytes(b"not an ELF")
        output = Path(self.temp.name) / "rejected.ko"
        self.assertNotEqual(self.derive(invalid, output).returncode, 0)
        self.assertNotEqual(self.derive(SOURCE, output, "6.1.162 bad").returncode, 0)
        self.assertFalse(output.exists())

    def test_symbol_crc_entries_are_rejected(self):
        source = bytearray(SOURCE.read_bytes())
        table, entry_size, _, sections = elf_sections(source)
        index = sections["__versions"][0]
        struct.pack_into("<Q", source, table + index * entry_size + 32, 64)
        fixture = Path(self.temp.name) / "with-crc.ko"
        fixture.write_bytes(source)
        output = Path(self.temp.name) / "crc-rejected.ko"
        result = self.derive(fixture, output)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("symbol CRC", result.stderr)
        self.assertFalse(output.exists())


if __name__ == "__main__":
    unittest.main()
