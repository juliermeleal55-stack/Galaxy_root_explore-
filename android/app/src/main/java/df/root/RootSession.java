package df.root;

/** Process-local foreground guard shared with the Capacitor root plugin. */
public final class RootSession {
    public static volatile boolean foreground = false;
    /** Set only after a fresh root-channel id -u returns exactly 0. */
    public static volatile boolean rootUidConfirmed = false;
    /** Set only after validated ksud evidence and a fresh post-load id -u = 0. */
    public static volatile boolean kernelSuConfirmed = false;
    /** Independent /system/bin/sh FIFO daemon, proven by another uid=0. */
    public static volatile boolean rootChannelReady = false;
    /** The old accept-loop worker can no longer execute the libbase stage. */
    public static volatile boolean stageWorkerStopped = false;
    public static volatile boolean stageWorkerDisposed = false;
    public static volatile int stageWorkerPid = -1;

    private RootSession() {}
}
