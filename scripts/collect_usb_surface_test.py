import unittest

from collect_device_info import collect
from collect_usb_surface import collect_surface, parse_service_list


class FakeAdb:
    def __init__(self):
        self.calls = []
        self.responses = {
            ("shell", "id"): "uid=2000(shell) gid=2000(shell) groups=1003(graphics)",
            ("shell", "getenforce"): "Enforcing",
            ("shell", "getprop", "ro.debuggable"): "0",
            ("shell", "getprop", "ro.secure"): "1",
            ("shell", "service", "list"): "Found 2 services:\n0  activity: [android.app.IActivityManager]\n1  surfaceflinger: []\n",
            ("shell", "getprop", "ro.product.model"): "SM-G990E",
            ("shell", "getprop", "ro.product.device"): "r9s",
        }

    def __call__(self, *args):
        self.calls.append(args)
        return self.responses.get(args, "")


class UsbSurfaceTest(unittest.TestCase):
    def test_parses_service_manager_inventory(self):
        services = parse_service_list("Found 2 services:\n0  activity: [android.app.IActivityManager]\n1  surfaceflinger: []\n")
        self.assertEqual(len(services), 2)
        self.assertEqual(services[0]["name"], "activity")
        self.assertEqual(services[1]["interfaceName"], "")

    def test_parser_deduplicates_and_ignores_non_service_lines(self):
        services = parse_service_list("0  activity: [first]\n0  activity: [first]\nnot a service\n")
        self.assertEqual(services, [{"name": "activity", "interfaceName": "first"}])

    def test_collection_never_escalates_or_invokes_listed_services(self):
        adb = FakeAdb()
        report = collect_surface(adb)
        self.assertEqual(report["source"], "adb-readonly")
        self.assertEqual(report["device"]["model"], "SM-G990E")
        self.assertEqual(report["environment"]["selinux"], "Enforcing")
        self.assertEqual(len(report["services"]), 2)
        forbidden = {"su", "setprop", "pm", "appops", "dumpsys", "content"}
        self.assertFalse(any(any(part in forbidden for part in call) for call in adb.calls))
        self.assertFalse(any(call[:2] == ("shell", "service") and call[2:] != ("list",) for call in adb.calls))
        self.assertFalse(any(call[0] == "root" for call in adb.calls))
        self.assertNotIn("serial", str(report).lower())


if __name__ == "__main__":
    unittest.main()
