#!/system/bin/sh
# Persistent post-hook root command channel. The interpreter is the trusted
# /system/bin/sh; no anonymous executable or app-private binary is launched.
PATH=/system/bin:/vendor/bin:/system_ext/bin
export PATH
F=/dev/dfFC
R=/dev/dfFR
RC=/dev/dfFRC
umask 000

fail() {
    code=$1
    shift
    echo "DFROOT_CHANNEL_RC=$code" > "$RC"
    rm -f "$R"
    echo "HZH4 root channel failed rc=$code: $*"
    exit "$code"
}

rm -f "$F" "$RC" || fail 10 "cannot clear old channel"
mkfifo "$F" || fail 11 "mkfifo"
chmod 0666 "$F" || fail 12 "chmod fifo"
# A read-write descriptor prevents EOF between one-shot Java writers.
exec 3<>"$F" || fail 13 "open command fifo"
echo 'READY=1' > "$R" || fail 14 "cannot publish readiness"

while IFS= read -r cmd <&3; do
    [ -n "$cmd" ] || continue
    /system/bin/sh -c "$cmd"
done
fail 15 "command channel closed"
