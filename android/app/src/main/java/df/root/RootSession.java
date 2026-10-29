package df.root;

/** Process-local foreground guard shared with the Capacitor root plugin. */
public final class RootSession {
    public static volatile boolean foreground = false;
    /** Set only after a fresh root-channel id -u returns exactly 0. */
    public static volatile boolean rootUidConfirmed = false;
    /** Set only after native restoration returns rc 0 in this process. */
    public static volatile boolean cleanupConfirmed = false;
    /** Set only after SELinux/swappiness/dfWB pass through the external FIFO. */
    public static volatile boolean rootEnvironmentConfirmed = false;
    /** Set only after insmod, exact 32601/UAPI 2/LKM and a fresh post-core uid=0. */
    public static volatile boolean kernelSuCoreConfirmed = false;
    /** Set only after post-cleanup mounts/services, exact debug-info and uid=0. */
    public static volatile boolean kernelSuConfirmed = false;
    /** FIFO/readiness published by the worker after it execs /system/bin/sh. */
    public static volatile boolean rootChannelReady = false;
    /** Set only after UID 0 proves the external channel; releases native restoration. */
    public static volatile boolean rootServiceExternal = false;

    private RootSession() {}
}
