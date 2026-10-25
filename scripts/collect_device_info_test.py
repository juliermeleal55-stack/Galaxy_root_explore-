import unittest

from collect_device_info import collect


class FakeAdb:
    def __init__(self, responses=None):
        self.responses = responses or {}
        self.calls = []

    def __call__(self, *args):
        self.calls.append(args)
        return self.responses.get(args, "")


class CollectorTest(unittest.TestCase):
    def test_collects_only_allowlisted_read_only_data(self):
        adb = FakeAdb({
            ("shell", "getprop", "ro.product.model"): "SM-G990E\n",
            ("shell", "getprop", "ro.product.device"): "r9s",
            ("shell", "getprop", "ro.soc.model"): "exynos2100",
            ("shell", "getprop", "ro.build.version.sdk"): "36",
            ("shell", "getprop", "ro.build.version.incremental"): "G990EXXSTEST1",
            ("shell", "uname", "-r"): "5.4.0-test",
            ("shell", "cat", "/proc/version"): "Linux version 5.4.0-test",
            ("shell", "getprop", "ro.boot.flash.locked"): "1",
            ("shell", "getprop", "ro.boot.vbmeta.device_state"): "unlocked",
        })
        result = collect(adb)
        self.assertEqual(result["model"], "SM-G990E")
        self.assertEqual(result["codename"], "r9s")
        self.assertEqual(result["soc"], "exynos2100")
        self.assertEqual(result["bootloader"], "locked")
        self.assertNotIn("imei", result)
        self.assertNotIn("serial", result)
        self.assertTrue(all(call[0] == "shell" for call in adb.calls))
        self.assertTrue(all(call[1] in {"getprop", "uname", "cat"} for call in adb.calls))
        self.assertFalse(any("su" in call for call in adb.calls))
        self.assertFalse(any("serial" in " ".join(call).lower() for call in adb.calls))

    def test_missing_bootloader_state_is_unknown(self):
        result = collect(FakeAdb())
        self.assertEqual(result["bootloader"], "unknown")

    def test_unlocked_requires_an_explicit_signal(self):
        adb = FakeAdb({
            ("shell", "getprop", "ro.boot.flash.locked"): "0",
        })
        self.assertEqual(collect(adb)["bootloader"], "unlocked")


if __name__ == "__main__":
    unittest.main()
