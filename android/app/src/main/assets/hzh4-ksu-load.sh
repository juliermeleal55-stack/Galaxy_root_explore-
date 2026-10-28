#!/system/bin/sh
# Synchronous HZH4 KernelSU load after the independent root identity proof.
# /proc/modules is only a preliminary signal. Success requires the pinned
# 32601/UAPI 2/LKM debug-info tuple and is repeated by the Java controller.
D=/data/adb/ksu
PATH=/system/bin:/vendor/bin:/system_ext/bin
export PATH
SYS_KSUD=/system_ext/bin/ksud
RC_FILE=/dev/dfKsuRc
INFO_FILE=/dev/dfKsuInfo
MOUNT_LOG=/dev/dfKsuMounts
SERVICE_LOG=/dev/dfKsuServices

fail() {
    code=$1
    shift
    case "$code" in ''|*[!0-9]*|0) code=99 ;; esac
    echo "DFKSU_RC=$code" > "$RC_FILE"
    echo "HZH4 KernelSU loader failed rc=$code: $*"
    exit "$code"
}

rm -f "$RC_FILE" "$INFO_FILE" "$MOUNT_LOG" "$SERVICE_LOG" || fail 90 "cannot clear old evidence"
[ -f "$D/kko" ] || fail 91 "HZH4 kko is absent"
[ -x "$D/mrun.sh" ] || fail 91 "mrun.sh is absent"
if grep -q '^kernelsu ' /proc/modules 2>/dev/null; then
    fail 92 "a pre-existing kernelsu module will not be adopted; reboot first"
fi

cp "$D/kko" /dev/k.ko || fail 93 "cannot copy HZH4 kko"
chmod 644 /dev/k.ko || fail 93 "cannot set kko permissions"
/vendor/bin/insmod /dev/k.ko nokprobe=1 allow_shell=1 nopolicy=1 dpolicy_inject=1
insmod_rc=$?
[ "$insmod_rc" -eq 0 ] || fail 94 "insmod rc=$insmod_rc"
grep -q '^kernelsu ' /proc/modules 2>/dev/null || fail 95 "insmod returned zero without a kernelsu LKM signal"

sh "$D/mrun.sh" mounts > "$MOUNT_LOG" 2>&1
mount_rc=$?
cat "$MOUNT_LOG"
[ "$mount_rc" -eq 0 ] || fail 96 "mrun mounts rc=$mount_rc"
if grep -q 'FAIL' "$MOUNT_LOG" || grep -q 'WARNING' "$MOUNT_LOG"; then
    fail 96 "mrun mounts reported incomplete operations"
fi

sh "$D/mrun.sh" services > "$SERVICE_LOG" 2>&1
service_rc=$?
cat "$SERVICE_LOG"
[ "$service_rc" -eq 0 ] || fail 97 "mrun services rc=$service_rc"
if grep -q 'FAIL' "$SERVICE_LOG" || grep -q 'WARNING' "$SERVICE_LOG"; then
    fail 97 "mrun services reported incomplete operations"
fi

[ -x "$SYS_KSUD" ] || fail 98 "DEFEX-safe system-path ksud is unavailable"
"$SYS_KSUD" debug info > "$INFO_FILE" 2>&1 || fail 98 "ksud debug info failed"
cat "$INFO_FILE"
grep -q '^version: 32601$' "$INFO_FILE" || fail 98 "kernel version mismatch"
grep -q '^uapi_version: 2$' "$INFO_FILE" || fail 98 "UAPI mismatch"
grep -q '^lkm: true$' "$INFO_FILE" || fail 98 "LKM flag absent"

echo "HZH4 KernelSU 32601/UAPI 2 LKM load and initialization confirmed"
echo "DFKSU_RC=0" > "$RC_FILE" || exit 99
exit 0
