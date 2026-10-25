import { describe, expect, it } from 'vitest';
import { parseUsbSurface } from './usbSurface';

const valid = {
  schema: 'galaxy-root-explore/usb-surface-v1',
  createdAt: '2026-10-25T00:00:00Z',
  source: 'adb-readonly',
  device: { model: 'SM-G990E', codename: 'r9s', serial: 'do-not-copy' },
  environment: { identity: 'uid=2000(shell)', selinux: 'Enforcing', debuggable: '0', secure: '1', extra: 'drop' },
  services: [
    { name: 'activity', interfaceName: 'android.app.IActivityManager', extra: 'drop' },
    { name: '', interfaceName: 'ignore-empty' },
  ],
  collectionPolicy: ['adb shell id', 'adb shell service list'],
};

describe('importação da superfície ADB', () => {
  it('valida schema e mantém somente campos permitidos', () => {
    const report = parseUsbSurface(JSON.stringify(valid));
    expect(report.device.model).toBe('SM-G990E');
    expect(report.services).toHaveLength(1);
    expect(report.services[0]).toEqual({ name: 'activity', interfaceName: 'android.app.IActivityManager' });
    expect(JSON.stringify(report)).not.toContain('do-not-copy');
    expect(JSON.stringify(report.environment)).not.toContain('extra');
    expect(report.notice).toContain('não é necessariamente');
  });

  it('rejeita outro schema para não confundir relatórios', () => {
    expect(() => parseUsbSurface(JSON.stringify({ ...valid, schema: 'other' }))).toThrow('Schema ADB');
    expect(() => parseUsbSurface('[]')).toThrow('objeto JSON');
    expect(() => parseUsbSurface('{')).toThrow('JSON válido');
  });

  it('rejeita lista de serviços ausente ou excessiva', () => {
    expect(() => parseUsbSurface(JSON.stringify({ ...valid, services: undefined }))).toThrow('4096');
    expect(() => parseUsbSurface(JSON.stringify({ ...valid, services: new Array(4097).fill({ name: 'x' }) }))).toThrow('4096');
  });
});
