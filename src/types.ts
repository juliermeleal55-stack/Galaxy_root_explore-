export type ViewId = 'root' | 'diagnostic' | 'bootlab' | 'methods' | 'safety';

export type DeviceSource = 'android' | 'adb' | 'manual' | 'base-profile';

export interface DeviceInfo {
  model: string;
  codename: string;
  soc: string;
  androidRelease: string;
  sdk: string;
  securityPatch: string;
  buildId: string;
  firmware: string;
  buildFingerprint: string;
  kernelRelease: string;
  kernelVersion: string;
  abi: string;
  bootloader: string;
}

export type DeviceField = keyof DeviceInfo;

export type MethodKind = 'temporary-exploit' | 'bootloader';
export type MethodMaturity = 'research' | 'external' | 'manual';

export interface FirmwareTarget {
  id: string;
  models: string[];
  codenames: string[];
  firmware: string;
  kernelRelease: string;
  kernelReleasePrefix?: boolean;
  androidRelease?: string;
  sdk?: string;
  securityPatch?: string;
  abi?: string;
  buildFingerprint?: string;
  verification: 'static-analysis' | 'community-reported' | 'device-tested' | 'experimental-derived';
  adapterIntegrated: boolean;
}

export interface RootMethod {
  id: 'dfroot' | 'ghostlock' | 'magisk';
  name: string;
  shortName: string;
  vulnerability?: string;
  kind: MethodKind;
  maturity: MethodMaturity;
  summary: string;
  description: string;
  sourceUrl: string;
  sourceLabel: string;
  supportedModels: string[];
  supportedCodenames: string[];
  unsupportedModels?: string[];
  targets: FirmwareTarget[];
  requirements: string[];
  risks: string[];
  persistence: string;
  snapshotDate: string;
}

export type CompatibilityStatus =
  | 'ready'
  | 'research'
  | 'manual'
  | 'unsupported'
  | 'needs-data';

export interface MethodEvaluation {
  methodId: RootMethod['id'];
  status: CompatibilityStatus;
  title: string;
  reason: string;
  missingFields: DeviceField[];
  matchedTarget?: FirmwareTarget;
  canExecute: boolean;
}

export interface DeviceReport {
  schema: 'galaxy-root-explore/device-report-v1';
  createdAt: string;
  appVersion: string;
  source: DeviceSource;
  device: DeviceInfo;
  evaluations: MethodEvaluation[];
  notice: string;
}
