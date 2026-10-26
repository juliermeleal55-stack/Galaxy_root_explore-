#!/system/bin/sh
# Synchronous KernelSU load through the root sud socket. Unlike late-load,
# these commands do not daemonize before reporting their actual result.
K=/data/adb/ksud
M=/dev/k.ko
RC_FILE=/dev/dfKsuRc
INFO_FILE=/dev/dfKsuInfo
fail() {
  code=$1
  echo "$code" > "$RC_FILE"
  echo "E2S KernelSU loader failed rc=$code"
  exit "$code"
}
rm -f "$RC_FILE" "$INFO_FILE" || fail 94
check_info() {
  "$K" debug info > "$INFO_FILE" 2>&1 || return $?
  cat "$INFO_FILE"
  grep -q '^version: 32687$' "$INFO_FILE" || return 90
  grep -q '^uapi_version: 5$' "$INFO_FILE" || return 91
  grep -q '^lkm: true$' "$INFO_FILE" || return 92
  return 0
}

"$K" debug info > "$INFO_FILE" 2>&1 || fail $?
if grep -q '^version: 32687$' "$INFO_FILE"; then
  echo "KernelSU 32687 already present; skipping insmod"
elif grep -q '^version: 0$' "$INFO_FILE"; then
  "$K" insmod "$M" allow_shell=1 || fail $?
else
  cat "$INFO_FILE"
  fail 93
fi

check_info || fail $?
"$K" install || fail $?
"$K" post-fs-data || fail $?
"$K" services || fail $?
"$K" boot-completed || fail $?
check_info || fail $?
echo 0 > "$RC_FILE" || fail 95
echo "E2S KernelSU 32687/UAPI 5 synchronous load confirmed"
exit 0
