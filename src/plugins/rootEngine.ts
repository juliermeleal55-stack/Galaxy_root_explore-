import { registerPlugin } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';

export type RootStage = 'preflight' | 'exploit' | 'root' | 'kernelsu' | 'complete' | 'failed';

export interface RootStatus {
  supported: boolean;
  targetSupported: boolean;
  model: string;
  codename: string;
  firmware: string;
  kernelRelease: string;
  androidRelease: string;
  sdk: string;
  abi: string;
  targetFirmware: string;
  targetKernel: string;
  managerDetected: boolean;
  managerInstalled: boolean;
  managerVersion: number;
  requiredManagerVersion: number;
  rooted: boolean;
  partialRoot: boolean;
  rootLevel: 'none' | 'partial' | 'temporary';
  kernelSuLoaded: boolean;
  selinux: string;
  running: boolean;
  attemptConsumed: boolean;
  reasons: string[];
  alreadyActive?: boolean;
  interruptedPhase?: string;
  interruptedAt?: number;
  /** Battery percentage reported by the system, or -1 when unreadable. */
  batteryLevel?: number;
  /** True while the device is charging or full. */
  charging?: boolean;
  /** Which API produced the reading: `broadcast`, `property` or `indisponivel`. */
  batterySource?: string;
}

export interface SavedRootLog {
  log: string;
  interrupted: boolean;
  state?: 'running' | 'failed' | 'complete' | 'root-only' | 'cleanup-only';
  phase?: string;
  updatedAt?: number;
  /** Kernel messages captured by the hzh4.9 root flight recorder. */
  kernelLog?: string;
  /** Seconds since the recorder last wrote, or -1 when it never ran. */
  kernelLogAgeSeconds?: number;
  /** True when the root recorder left its header in the evidence file. */
  kernelLogRecorded?: boolean;
  /** pstore/ramoops content from a previous boot, when readable without root. */
  previousBootLog?: string;
  /** Full bootloader verdict for the previous boot (hzh4.10). */
  bootReason?: string;
  /** One-line form of the same verdict, e.g. `ro.boot.bootreason=0x9`. */
  bootReasonSummary?: string;
  /** Interesting lines from anywhere in the evidence file (hzh4.11). */
  kernelLogHighlights?: string;
  /** First lines of the evidence file, including the snapshot header. */
  kernelLogHead?: string;
  /** Line/dir census of the whole file, e.g. `linhas=2751 dfs=12 avc=0`. */
  kernelLogCensus?: string;
}

export interface RootProgressEvent {
  stage: RootStage;
  state: 'active' | 'error';
  message: string;
  at: number;
}

export interface RootLogEvent {
  message: string;
  at: number;
}

interface RootEngineContract {
  getStatus(): Promise<RootStatus>;
  getSavedLog(): Promise<SavedRootLog>;
  start(options: { acceptedRisk: boolean }): Promise<RootStatus & { started?: boolean }>;
  addListener(event: 'rootLog', callback: (event: RootLogEvent) => void): Promise<PluginListenerHandle>;
  addListener(event: 'rootProgress', callback: (event: RootProgressEvent) => void): Promise<PluginListenerHandle>;
  addListener(event: 'rootStatus', callback: (event: RootStatus) => void): Promise<PluginListenerHandle>;
}

export const RootEngine = registerPlugin<RootEngineContract>('RootEngine');

export const ROOT_MANAGER_URL = 'https://github.com/kurtulusakyuz/dfroot-s21/releases/tag/o1s-HZC2-v3';
