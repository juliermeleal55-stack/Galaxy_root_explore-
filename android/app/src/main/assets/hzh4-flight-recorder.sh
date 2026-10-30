#!/system/bin/sh
# hzh4.10 flight recorder.
#
# This script is NOT part of the exploit. It runs only from the already
# established uid=0 FIFO channel and its single job is to preserve evidence:
# every kernel message is appended to a file that the app itself can read, so
# a later panic, blue screen or reboot cannot erase the kernel's last words.
#
# The exploit chain, its offsets, its stage and its ordering are unchanged.
#
# Revision history that matters for reading the file:
#   hzh4.9  replayed the ring buffer line by line and called sync() from inside
#           that loop. The resume backlog contains many "watchdog" lines, so a
#           whole-filesystem flush fired per matching line and the replay was
#           still several lines behind the live edge when the device reset.
#           Everything newer than the previous suspend was therefore lost.
#   hzh4.10 snapshots the whole ring buffer with a single dmesg() call first and
#           keeps every line after that with a reader that never flushes, while
#           a detached one-second syncer makes the file durable.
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

# Flush only the evidence file. A global sync() also pushes every dirty page the
# exploit created, which is extra load in exactly the window we are trying to
# observe. toybox sync accepts a file list; fall back to the global call only
# when the argument form is refused.
flush() {
    sync "$LOG" 2>/dev/null || sync
}

printf '@recorder start epoch=%s uptime=%s\n' \
    "$(date +%s)" "$(cut -d' ' -f1 /proc/uptime 2>/dev/null)" >> "$LOG" 2>/dev/null
printf '@recorder uid=%s context=%s enforce=%s\n' \
    "$(id -u 2>/dev/null)" \
    "$(cat /proc/self/attr/current 2>/dev/null || cat /proc/self/attr/curr 2>/dev/null)" \
    "$(cat /sys/fs/selinux/enforce 2>/dev/null)" >> "$LOG" 2>/dev/null
flush

# One syscall for the whole backlog, taken first. This is the line that hzh4.9
# got wrong: the evidence that matters (the module's own printk, the security
# monitor, the zram error) sits at the newest end of the buffer, and a slow
# replay reaches it only after the device is already gone. The ring buffer is
# also the only thing here that a reboot destroys, so it is copied before the
# pstore import.
if command -v dmesg >/dev/null 2>&1; then
    dmesg >> "$LOG" 2>/dev/null
    printf '@recorder snapshot rc=%s bytes=%s\n' \
        "$?" "$(wc -c < "$LOG" 2>/dev/null)" >> "$LOG" 2>/dev/null
else
    printf '@recorder snapshot rc=missing\n' >> "$LOG" 2>/dev/null
fi
flush

# A panic stops every other CPU before the reboot, so this recorder cannot
# witness the panic itself. pstore/ramoops is the only buffer that survives
# that event; import it before it is overwritten by the next boot.
for f in /sys/fs/pstore/console-ramoops* /sys/fs/pstore/dmesg-ramoops* /proc/last_kmsg; do
    [ -f "$f" ] || continue
    [ -r "$f" ] || continue
    printf '@pstore %s\n' "$f" >> "$LOG" 2>/dev/null
    cat "$f" >> "$LOG" 2>/dev/null
done

# Durability must not stall the reader. Flush from a separate process once per
# second instead of flushing inside the read loop; cap the loop so it cannot
# outlive the reader.
syncer() {
    n=0
    while [ "$n" -lt 3600 ]; do
        sleep 1
        flush
        n=$((n + 1))
    done
}
syncer &
SYNCER=$!

lines=0
bytes=0
# cat /dev/kmsg streams numbered records as uid 0; dmesg -w is the fallback for
# builds where the device node is hidden from this context. The records below
# can repeat what the snapshot already captured; the numbered prefix keeps the
# duplicate unambiguous and ordering still holds.
stream() {
    cat /dev/kmsg 2>/dev/null || dmesg -w 2>/dev/null
}

stream | { while IFS= read -r line; do
    printf '%s\n' "$line" >> "$LOG" 2>/dev/null
    lines=$((lines + 1))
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
flush
}
kill "$SYNCER" 2>/dev/null
