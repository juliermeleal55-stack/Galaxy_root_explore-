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
  kernelSuLoaded: boolean;
  selinux: string;
  running: boolean;
  attemptConsumed: boolean;
  reasons: string[];
  alreadyActive?: boolean;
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
  getSavedLog(): Promise<{ log: string }>;
  start(options: { acceptedRisk: boolean }): Promise<RootStatus & { started?: boolean }>;
  addListener(event: 'rootLog', callback: (event: RootLogEvent) => void): Promise<PluginListenerHandle>;
  addListener(event: 'rootProgress', callback: (event: RootProgressEvent) => void): Promise<PluginListenerHandle>;
  addListener(event: 'rootStatus', callback: (event: RootStatus) => void): Promise<PluginListenerHandle>;
}

export const RootEngine = registerPlugin<RootEngineContract>('RootEngine');

export const ROOT_MANAGER_URL = 'https://github.com/diabl0w/KernelSU/releases/tag/samsung-v2.2';
