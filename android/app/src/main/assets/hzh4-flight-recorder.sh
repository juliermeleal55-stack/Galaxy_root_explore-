#!/system/bin/sh
# hzh4.9 flight recorder.
#
# This script is NOT part of the exploit. It runs only from the already
# established uid=0 FIFO channel and its single job is to preserve evidence:
# every kernel message is appended to a file that the app itself can read, so
# a later panic, blue screen or reboot cannot erase the kernel's last words.
#
# The exploit chain, its offsets, its stage and its ordering are unchanged.
PATH=/system/bin:/vendor/bin:/system_ext/bin:$PATH
export PATH
APP=/data/user_de/0/br.org.galaxyrootexplore
LOG="$APP/k9.log"
# Keep the app-private file when the root context can write there; otherwise
# use shell_data_file, which the app already reads for loader stderr.
if ! printf '' >> "$LOG" 2>/dev/null; then
    LOG=/data/local/tmp/hzh4-k9.log
fi
if ! printf '' >> "$LOG" 2>/dev/null; then
    exit 0
fi

printf '@recorder start epoch=%s uptime=%s\n' \
    "$(date +%s)" "$(cut -d' ' -f1 /proc/uptime 2>/dev/null)" >> "$LOG" 2>/dev/null
printf '@recorder uid=%s context=%s enforce=%s\n' \
    "$(id -u 2>/dev/null)" \
    "$(cat /proc/self/attr/current 2>/dev/null || cat /proc/self/attr/curr 2>/dev/null)" \
    "$(cat /sys/fs/selinux/enforce 2>/dev/null)" >> "$LOG" 2>/dev/null
sync

# A panic stops every other CPU before the reboot, so this recorder cannot
# witness the panic itself. pstore/ramoops is the only buffer that survives
# that event; import it here, before it is overwritten by this boot.
for f in /sys/fs/pstore/console-ramoops* /sys/fs/pstore/dmesg-ramoops* /proc/last_kmsg; do
    [ -f "$f" ] || continue
    [ -r "$f" ] || continue
    printf '@pstore %s\n' "$f" >> "$LOG" 2>/dev/null
    cat "$f" >> "$LOG" 2>/dev/null
done

lines=0
bytes=0
# cat /dev/kmsg streams numbered records as uid 0; dmesg -w is the fallback for
# builds where the device node is hidden from this context.
stream() {
    cat /dev/kmsg 2>/dev/null || dmesg -w 2>/dev/null
}

# Record whether the syslog path itself is permitted; a denied read is also
# evidence and must not look like a silent recorder.
if command -v dmesg >/dev/null 2>&1; then
    dmesg >/dev/null 2>/dev/null
    printf '@recorder dmesg_rc=%s\n' "$?" >> "$LOG" 2>/dev/null
else
    printf '@recorder dmesg_rc=missing\n' >> "$LOG" 2>/dev/null
fi

stream | { while IFS= read -r line; do
    printf '%s\n' "$line" >> "$LOG" 2>/dev/null
    case "$line" in
        # Persist the interesting lines immediately; a panic can arrive before
        # the next scheduled sync.
        *panic*|*PANIC*|*BUG*|*Oops*|*"Unable to handle"*|*"Call trace"*|\
        *watchdog*|*RKP*|*KDP*|*DEFEX*|*"avc: denied"*|*"Bad page"*|\
        *"Internal error"*|*SWRESET*|*emergency*)
            sync ;;
    esac
    lines=$((lines + 1))
    # Batch the routine flush: the backlog is large and a sync per line would
    # stall this device during the exact window we are trying to observe.
    if [ $((lines % 200)) -eq 0 ]; then
        sync
    fi
    # Bounded growth: rotate to the most recent 256 KiB when passing 512 KiB.
    if [ $((lines % 5000)) -eq 0 ]; then
        bytes=$(wc -c < "$LOG" 2>/dev/null)
        case "$bytes" in
            ''|*[!0-9]*) bytes=0 ;;
        esac
        if [ "$bytes" -gt 524288 ]; then
            tail -c 262144 "$LOG" > "$LOG.tmp" 2>/dev/null && mv "$LOG.tmp" "$LOG" 2>/dev/null
        fi
    fi
done
printf '@recorder stopped lines=%s\n' "$lines" >> "$LOG" 2>/dev/null
sync
}
