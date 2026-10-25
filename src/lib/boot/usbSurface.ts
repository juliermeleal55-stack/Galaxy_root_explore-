import { cleanText, sanitizeDeviceInfo } from '../device';
import type { UsbService, UsbSurfaceReport } from './types';

export function parseUsbSurface(raw: string): UsbSurfaceReport {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('O arquivo de superfície não contém JSON válido.');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('O relatório ADB precisa ser um objeto JSON.');
  const record = parsed as Record<string, unknown>;
  if (record.schema !== 'galaxy-root-explore/usb-surface-v1') throw new Error('Schema ADB não reconhecido. Use o coletor collect_usb_surface.py desta versão.');
  if (!Array.isArray(record.services) || record.services.length > 4096) throw new Error('A lista de serviços está ausente ou excede 4096 entradas.');

  const environment = record.environment && typeof record.environment === 'object'
    ? record.environment as Record<string, unknown>
    : {};
  const services: UsbService[] = record.services.map((entry) => {
    if (!entry || typeof entry !== 'object') return { name: '', interfaceName: '' };
    const item = entry as Record<string, unknown>;
    return { name: cleanText(item.name, 512), interfaceName: cleanText(item.interfaceName, 1024) };
  }).filter((service) => service.name);

  return {
    schema: 'galaxy-root-explore/usb-surface-v1',
    createdAt: cleanText(record.createdAt, 64),
    source: 'adb-readonly',
    device: sanitizeDeviceInfo(record.device),
    environment: {
      identity: cleanText(environment.identity, 2048),
      selinux: cleanText(environment.selinux, 128),
      debuggable: cleanText(environment.debuggable, 32),
      secure: cleanText(environment.secure, 32),
    },
    services,
    collectionPolicy: Array.isArray(record.collectionPolicy)
      ? record.collectionPolicy.slice(0, 32).map((item) => cleanText(item, 512)).filter(Boolean)
      : [],
    notice: 'Inventário autorizado e somente leitura. Um serviço listado não é necessariamente oculto, acessível ou vulnerável.',
  };
}
