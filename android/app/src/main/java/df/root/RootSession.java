package df.root;

/** Process-local foreground guard shared with the Capacitor root plugin. */
public final class RootSession {
    public static volatile boolean foreground = false;
    /** Set only after a fresh root-channel id -u returns exactly 0. */
    public static volatile boolean rootUidConfirmed = false;
    /** Set only after validated ksud evidence and a fresh post-load id -u = 0. */
    public static volatile boolean kernelSuConfirmed = false;
    /** FIFO/readiness published by the worker after it execs /system/bin/sh. */
    public static volatile boolean rootChannelReady = false;
    /** Set only after UID 0 proves the external channel; releases native restoration. */
    public static volatile boolean rootServiceExternal = false;

    private RootSession() {}
}
