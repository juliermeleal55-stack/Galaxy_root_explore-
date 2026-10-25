export type BootFindingSeverity = 'critical' | 'warning' | 'info' | 'pass';

export interface BootFinding {
  id: string;
  severity: BootFindingSeverity;
  title: string;
  description: string;
  evidence?: string;
}

export interface BootSegment {
  name: 'kernel' | 'ramdisk' | 'second' | 'dtb' | 'signature';
  offset: number;
  size: number;
  end: number;
  compression: string;
}

export interface ParsedBootImage {
  headerVersion: number;
  headerSize: number;
  pageSize: number;
  osVersion: string;
  securityPatch: string;
  boardName: string;
  cmdline: string;
  kernelAddress?: string;
  ramdiskAddress?: string;
  segments: BootSegment[];
}

export interface BootProfileEvaluation {
  profileId: 'sm-g990e-r9s';
  status: 'consistent' | 'review' | 'conflict';
  title: string;
  reasons: string[];
}

export interface BootAnalysisReport {
  schema: 'galaxy-root-explore/boot-analysis-v1';
  createdAt: string;
  fileName: string;
  fileSize: number;
  sha256: string;
  image: ParsedBootImage;
  kernelVersion: string;
  findings: BootFinding[];
  profile: BootProfileEvaluation;
  notice: string;
}

export interface BootAnalysisProgress {
  stage: 'reading' | 'hashing' | 'header' | 'hardening' | 'done';
  label: string;
  percent: number;
}

export interface UsbService {
  name: string;
  interfaceName: string;
}

export interface UsbSurfaceReport {
  schema: 'galaxy-root-explore/usb-surface-v1';
  createdAt: string;
  source: 'adb-readonly';
  device: import('../../types').DeviceInfo;
  environment: {
    identity: string;
    selinux: string;
    debuggable: string;
    secure: string;
  };
  services: UsbService[];
  collectionPolicy: string[];
  notice: string;
}
