package df.root;

/** Process-local foreground guard shared with the Capacitor root plugin. */
public final class RootSession {
    public static volatile boolean foreground = false;
    /** Set only after a fresh root-socket id -u returns exactly 0. */
    public static volatile boolean rootUidConfirmed = false;
    /** Set only after validated ksud evidence and a second fresh id -u = 0. */
    public static volatile boolean kernelSuConfirmed = false;

    private RootSession() {}
}
