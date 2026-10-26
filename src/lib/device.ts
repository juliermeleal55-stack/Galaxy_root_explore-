import type { DeviceField, DeviceInfo } from '../types';

export const EMPTY_DEVICE: DeviceInfo = {
  model: '',
  codename: '',
  soc: '',
  androidRelease: '',
  sdk: '',
  securityPatch: '',
  buildId: '',
  firmware: '',
  buildFingerprint: '',
  kernelRelease: '',
  kernelVersion: '',
  abi: '',
  bootloader: '',
};

export const S21_FE_EXYNOS_BASE: DeviceInfo = {
  ...EMPTY_DEVICE,
  model: 'SM-G990E',
  codename: 'r9s',
  soc: 'Exynos 2100',
  abi: 'arm64-v8a',
};

export const S24_PLUS_E2S_BASE: DeviceInfo = {
  ...EMPTY_DEVICE,
  model: 'SM-S926B',
  codename: 'e2s',
  soc: 'Exynos 2400',
  abi: 'arm64-v8a',
};

export const ESSENTIAL_FIELDS: DeviceField[] = [
  'model',
  'codename',
  'soc',
  'androidRelease',
  'securityPatch',
  'firmware',
  'buildFingerprint',
  'kernelRelease',
];

export const DEVICE_FIELD_LABELS: Record<DeviceField, string> = {
  model: 'Modelo',
  codename: 'Codinome',
  soc: 'Chipset',
  androidRelease: 'Android',
  sdk: 'API / SDK',
  securityPatch: 'Patch de segurança',
  buildId: 'Build ID',
  firmware: 'Firmware / incremental',
  buildFingerprint: 'Build fingerprint',
  kernelRelease: 'uname -r',
  kernelVersion: '/proc/version',
  abi: 'ABI',
  bootloader: 'Bootloader',
};

export function cleanText(value: unknown, maxLength = 4096): string {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLength);
}

export function normalizeModel(model: string): string {
  return cleanText(model, 64)
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/\/DS$/, '');
}

export function normalizeCodename(codename: string): string {
  return cleanText(codename, 64).toLowerCase();
}

export function sanitizeDeviceInfo(input: unknown): DeviceInfo {
  const source = input && typeof input === 'object' ? (input as Record<string, unknown>) : {};
  return Object.fromEntries(
    (Object.keys(EMPTY_DEVICE) as DeviceField[]).map((field) => [
      field,
      cleanText(source[field], field === 'kernelVersion' || field === 'buildFingerprint' ? 4096 : 512),
    ]),
  ) as unknown as DeviceInfo;
}

export function getMissingFields(device: DeviceInfo, fields: DeviceField[] = ESSENTIAL_FIELDS): DeviceField[] {
  return fields.filter((field) => !cleanText(device[field]));
}

export function getDeviceCompleteness(device: DeviceInfo): { present: number; total: number; percent: number } {
  const present = ESSENTIAL_FIELDS.length - getMissingFields(device).length;
  const total = ESSENTIAL_FIELDS.length;
  return { present, total, percent: Math.round((present / total) * 100) };
}

export function getDeviceFamily(device: DeviceInfo): string {
  const model = normalizeModel(device.model);
  if (model === 'SM-S926B') return 'Galaxy S24+ · Exynos 2400';
  if (model === 'SM-G990E') return 'Galaxy S21 FE 5G · Exynos';
  if (model === 'SM-G990B' || model === 'SM-G990B2') return 'Galaxy S21 FE 5G · Snapdragon';
  if (model) return model;
  return 'Galaxy não identificado';
}

export function isS21FeExynos(device: DeviceInfo): boolean {
  return normalizeModel(device.model) === 'SM-G990E' && normalizeCodename(device.codename) === 'r9s';
}

export function isS24PlusE2s(device: DeviceInfo): boolean {
  return normalizeModel(device.model) === 'SM-S926B' && normalizeCodename(device.codename) === 'e2s';
}
