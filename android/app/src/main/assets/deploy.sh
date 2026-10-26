#!/system/bin/sh
# Deploy the matched official 32687 pair without legacy symlink cycles.
S=${0%/*}
D=/data/adb/ksu
log() { echo "deploy: $1"; }
umask 022
mkdir -p "$D/bin" || exit 1
rm -f "$D/bin/ksud" /data/adb/ksud /dev/k.ko || exit 1
cp "$S/ksud" /data/adb/ksud || exit 1
cp "$S/kko" /dev/k.ko || exit 1
cp "$S/e2s-load.sh" "$D/e2s-load.sh" || exit 1
chmod 755 /data/adb/ksud "$D/e2s-load.sh" || exit 1
chmod 644 /dev/k.ko || exit 1
chmod 755 "$D" "$D/bin" /data/adb 2>/dev/null
log "official 32687 userspace and android14-6.1 module ready"
