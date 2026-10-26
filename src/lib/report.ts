import type { DeviceInfo, DeviceReport, DeviceSource } from '../types';
import { evaluateDevice } from './compatibility';
import { sanitizeDeviceInfo } from './device';

export const APP_VERSION = '0.3.3-s24.1';

export function createDeviceReport(device: DeviceInfo, source: DeviceSource, now = new Date()): DeviceReport {
  return {
    schema: 'galaxy-root-explore/device-report-v1',
    createdAt: now.toISOString(),
    appVersion: APP_VERSION,
    source,
    device: sanitizeDeviceInfo(device),
    evaluations: evaluateDevice(device),
    notice:
      'Relatório de compatibilidade, não atestado de vulnerabilidade. Gerar este arquivo não executa root, exploit ou escrita em partições.',
  };
}

export function serializeReport(report: DeviceReport): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}

export function parseDeviceImport(raw: string): DeviceInfo {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('O arquivo não contém um JSON válido.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('O JSON precisa conter um objeto de dispositivo.');
  }

  const record = parsed as Record<string, unknown>;
  const candidate = record.device && typeof record.device === 'object' ? record.device : record;
  const device = sanitizeDeviceInfo(candidate);

  if (!device.model && !device.buildFingerprint && !device.kernelRelease) {
    throw new Error('Nenhum campo reconhecido. Use um relatório deste app ou do coletor ADB.');
  }

  return device;
}

export function downloadReport(report: DeviceReport): void {
  const blob = new Blob([serializeReport(report)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const model = report.device.model || 'galaxy';
  anchor.href = url;
  anchor.download = `diagnostic-${model.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
