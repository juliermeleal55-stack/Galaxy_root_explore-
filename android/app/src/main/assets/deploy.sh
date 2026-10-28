#!/system/bin/sh
# Stage the reviewed HZH4 KernelSU support tree with a separate structured RC.
A=${0%/*}
D=/data/adb/ksu
PATH=/system/bin:/vendor/bin:/system_ext/bin
export PATH
RC_FILE=/dev/dfKsuDeployRc

fail() {
    code="$1"
    shift
    echo "DFKSU_DEPLOY_RC=$code" > "$RC_FILE"
    echo "HZH4_KSU_DEPLOY_FAIL=$*"
    exit "$code"
}

mkdir -p "$D/bin" || fail 10 mkdir
chmod 0755 /data/adb "$D" "$D/bin" || fail 11 chmod_dirs
cp "$A/mrun.sh" "$D/mrun.sh" || fail 12 copy_mrun
cp "$A/ksudshim.sh" "$D/ksudshim.sh" || fail 13 copy_shim
cp "$A/kko" "$D/kko" || fail 14 copy_kko
cp "$A/hzh4-ksu-load.sh" "$D/hzh4-ksu-load.sh" || fail 15 copy_loader
cp "$A/su" "$D/bin/su" || fail 16 copy_su
cp "$A/ksud" "$D/bin/ksud" || fail 17 copy_ksud
cp "$A/ksudrain" "$D/bin/ksudrain" || fail 18 copy_ksudrain
cp "$A/ksuev" "$D/bin/ksuev" || fail 19 copy_ksuev
cp "$A/busybox" "$D/bin/busybox" || fail 20 copy_busybox
chmod 0755 "$D/mrun.sh" "$D/ksudshim.sh" "$D/hzh4-ksu-load.sh" \
    "$D/bin/su" "$D/bin/ksud" "$D/bin/ksudrain" "$D/bin/ksuev" "$D/bin/busybox" \
    || fail 21 chmod_exec
chmod 0644 "$D/kko" || fail 22 chmod_module

# Exact paths and bytes prevent a stale foreign boot asset from being reused.
cmp "$A/kko" "$D/kko" >/dev/null 2>&1 || fail 23 verify_kko
cmp "$A/mrun.sh" "$D/mrun.sh" >/dev/null 2>&1 || fail 24 verify_mrun
cmp "$A/hzh4-ksu-load.sh" "$D/hzh4-ksu-load.sh" >/dev/null 2>&1 || fail 25 verify_loader
cmp "$A/su" "$D/bin/su" >/dev/null 2>&1 || fail 26 verify_su
cmp "$A/ksud" "$D/bin/ksud" >/dev/null 2>&1 || fail 27 verify_ksud
cmp "$A/busybox" "$D/bin/busybox" >/dev/null 2>&1 || fail 28 verify_busybox

echo 'DFKSU_DEPLOY_RC=0' > "$RC_FILE" || fail 29 write_rc
echo 'HZH4_KSU_DEPLOY_OK=1'
exit 0
