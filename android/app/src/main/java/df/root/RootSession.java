package df.root;

/** Process-local foreground guard shared with the Capacitor root plugin. */
public final class RootSession {
    public static volatile boolean foreground = false;

    private RootSession() {}
}
