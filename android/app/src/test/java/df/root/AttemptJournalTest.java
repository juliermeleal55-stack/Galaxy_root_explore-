package df.root;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class AttemptJournalTest {
    private AttemptJournal.Snapshot running() {
        return new AttemptJournal.Snapshot("boot-a", "running", "native_dfself_broker_trigger", 1234L);
    }

    @Test
    public void runningSnapshotIsInterruptedOnlyByAnotherBoot() {
        assertTrue(running().interruptedBy("boot-b"));
        assertFalse(running().interruptedBy("boot-a"));
        assertFalse(running().interruptedBy(""));
    }

    @Test
    public void terminalStatesAreNotKernelPanicEvidence() {
        assertFalse(new AttemptJournal.Snapshot(
                "boot-a", "failed", "native_cleanup", 1234L).interruptedBy("boot-b"));
        assertFalse(new AttemptJournal.Snapshot(
                "boot-a", "complete", "java_complete", 1234L).interruptedBy("boot-b"));
        assertFalse(new AttemptJournal.Snapshot(
                "boot-a", "root-only", "java_root_only", 1234L).interruptedBy("boot-b"));
    }

    @Test
    public void rootOnlySnapshotIsAValidTerminalState() {
        AttemptJournal.Snapshot parsed = AttemptJournal.Snapshot.parse(
                new AttemptJournal.Snapshot("boot-a", "root-only", "java_root_only", 1234L).serialize());
        assertNotNull(parsed);
        assertEquals("root-only", parsed.state);
        assertEquals("java_root_only", parsed.phase);
    }

    @Test
    public void cleanupOnlySnapshotIsAValidTerminalState() {
        AttemptJournal.Snapshot parsed = AttemptJournal.Snapshot.parse(
                new AttemptJournal.Snapshot("boot-a", "cleanup-only", "java_cleanup_only", 1234L).serialize());
        assertNotNull(parsed);
        assertEquals("cleanup-only", parsed.state);
        assertEquals("java_cleanup_only", parsed.phase);
        assertFalse(parsed.interruptedBy("boot-b"));
    }

    @Test
    public void snapshotRoundTripPreservesPhaseAndTimestamp() {
        AttemptJournal.Snapshot parsed = AttemptJournal.Snapshot.parse(running().serialize());
        assertNotNull(parsed);
        assertEquals("boot-a", parsed.bootId);
        assertEquals("running", parsed.state);
        assertEquals("native_dfself_broker_trigger", parsed.phase);
        assertEquals(1234L, parsed.updatedAt);
    }

    @Test
    public void malformedOrInjectedSnapshotsAreRejected() {
        assertNull(AttemptJournal.Snapshot.parse("not a snapshot"));
        assertNull(AttemptJournal.Snapshot.parse(
                "version=1\nboot=boot-a\nstate=running\nphase=bad phase\nupdated=1\n"));
        assertNull(AttemptJournal.Snapshot.parse(
                "version=2\nboot=boot-a\nstate=running\nphase=native_cleanup\nupdated=1\n"));
    }
}
