#!/system/bin/sh
# Root channel after the stage worker execs /system/bin/sh directly.
# No background launcher, anonymous executable or app-private binary.
PATH=/system/bin:/vendor/bin:/system_ext/bin
export PATH
F=/dev/dfFC
R=/dev/dfFR
RC=/dev/dfFRC
M=/dev/dfm0
L=/dev/dfFL
umask 000

fail() {
    code=$1
    shift
    echo "DFROOT_CHANNEL_RC=$code" > "$RC"
    rm -f "$R" "$M"
    echo "HZH4 root channel failed rc=$code: $*"
    exit "$code"
}

exec >"$L" 2>&1 || fail 9 "cannot open daemon log"
rm -f "$F" "$R" "$RC" "$M" || fail 10 "cannot clear old channel"
mkfifo "$F" || fail 11 "mkfifo"
chmod 0666 "$F" || fail 12 "chmod fifo"
# A read-write descriptor prevents EOF between one-shot Java writers.
exec 3<>"$F" || fail 13 "open command fifo"
echo 'READY=1' > "$R" || fail 14 "cannot publish readiness"
# Native/Java may open the identity window only after transport is ready.
echo 1 > "$M" || fail 15 "cannot publish daemon-ready"

while IFS= read -r cmd <&3; do
    [ -n "$cmd" ] || continue
    /system/bin/sh -c "$cmd"
done
fail 16 "command channel closed"
