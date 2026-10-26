import { describe, expect, it } from 'vitest';
import type { DeviceInfo } from '../types';
import { evaluateDevice, evaluateMethodById } from './compatibility';
import { EMPTY_DEVICE, getDeviceCompleteness, isS24PlusE2s, normalizeModel, S24_PLUS_E2S_BASE } from './device';
import { createDeviceReport, parseDeviceImport, serializeReport } from './report';

const E2S_TEST_DEVICE: DeviceInfo = {
  model: 'SM-S926B',
  codename: 'e2s',
  soc: 'Exynos 2400',
  androidRelease: '17',
  sdk: '37',
  securityPatch: '2026-09-05',
  buildId: 'TEST_BUILD',
  firmware: 'S926BXXUTEST1',
  buildFingerprint: 'samsung/e2s-test/e2s:17/TEST_BUILD/S926BXXUTEST1:user/release-keys',
  kernelRelease: '6.1.162-android14-11-gTEST',
  kernelVersion: 'Linux version 6.1.162-android14-11-gTEST (test@localhost) #1 SMP PREEMPT',
  abi: 'arm64-v8a',
  bootloader: 'locked',
};

describe('identidade do aparelho', () => {
  it('normaliza variante DS sem transformar S24+ em outro S24', () => {
    expect(normalizeModel(' sm-s926b/ds ')).toBe('SM-S926B');
    expect(normalizeModel('SM-S921B')).not.toBe(normalizeModel('SM-S926B'));
  });

  it('reconhece somente modelo e codinome E2S como alvo deste teste', () => {
    expect(isS24PlusE2s(S24_PLUS_E2S_BASE)).toBe(true);
    expect(isS24PlusE2s({ ...S24_PLUS_E2S_BASE, model: 'SM-S926U', codename: 'e2q' })).toBe(false);
  });

  it('marca o perfil-base como parcial', () => {
    expect(getDeviceCompleteness(S24_PLUS_E2S_BASE).percent).toBeLessThan(100);
  });
});

describe('avaliação fail-closed', () => {
  it('exige diagnóstico quando não há modelo', () => {
    for (const evaluation of evaluateDevice(EMPTY_DEVICE)) {
      expect(evaluation.status).toBe('needs-data');
      expect(evaluation.canExecute).toBe(false);
    }
  });

  it('mantém DFRoot em pesquisa para um E2S sem firmware alvo', () => {
    const result = evaluateMethodById(E2S_TEST_DEVICE, 'dfroot');
    expect(result.status).toBe('research');
    expect(result.matchedTarget).toBeUndefined();
    expect(result.canExecute).toBe(false);
  });

  it('não reutiliza payload DZDR no EZIF', () => {
    const result = evaluateMethodById(E2S_TEST_DEVICE, 'ghostlock');
    expect(result.status).toBe('unsupported');
    expect(result.reason).toContain('DZDR');
    expect(result.canExecute).toBe(false);
  });

  it('trata Magisk como procedimento manual, nunca como execução automática', () => {
    const result = evaluateMethodById(E2S_TEST_DEVICE, 'magisk');
    expect(result.status).toBe('manual');
    expect(result.canExecute).toBe(false);
  });

  it('não sugere a rota Magisk enquanto firmware ou bootloader estiverem pendentes', () => {
    const result = evaluateMethodById(S24_PLUS_E2S_BASE, 'magisk');
    expect(result.status).toBe('needs-data');
    expect(result.canExecute).toBe(false);
  });

  it('não libera outro modelo S24 ou o antigo HZH4', () => {
    const other = { ...E2S_TEST_DEVICE, model: 'SM-S921B', codename: 'e1s' };
    expect(evaluateMethodById(other, 'dfroot').status).toBe('unsupported');
    expect(evaluateMethodById(other, 'magisk').status).toBe('unsupported');
    const hzh4 = { ...E2S_TEST_DEVICE, model: 'SM-G990E', codename: 'r9s', firmware: 'G990EXXSOHZH4' };
    expect(evaluateMethodById(hzh4, 'dfroot').status).toBe('unsupported');
  });

  it('não libera um perfil aproximado', () => {
    for (const evaluation of evaluateDevice(E2S_TEST_DEVICE)) {
      expect(evaluation.canExecute).toBe(false);
    }
  });

  it('libera somente o alvo EZIF exato como derivado experimental', () => {
    const exact: DeviceInfo = {
      ...E2S_TEST_DEVICE,
      firmware: 'S926BXXUHEZIF',
      buildFingerprint: 'samsung/e2sxxx/e2s:17/TEST/S926BXXUHEZIF:user/release-keys',
      kernelRelease: '6.1.162-android14-11-g12345678-abS926BXXUHEZIF',
    };
    const result = evaluateMethodById(exact, 'dfroot');
    expect(result.status).toBe('ready');
    expect(result.canExecute).toBe(true);
    expect(result.matchedTarget?.verification).toBe('experimental-derived');
    expect(evaluateMethodById({ ...exact, kernelRelease: '6.1.157-android14-11' }, 'dfroot').canExecute).toBe(false);
    expect(evaluateMethodById({ ...exact, kernelRelease: '6.1.162-android14-110' }, 'dfroot').canExecute).toBe(false);
    expect(evaluateMethodById({ ...exact, firmware: 'S926BXXUEDZDR' }, 'dfroot').canExecute).toBe(false);
    expect(evaluateMethodById({ ...exact, androidRelease: '16', sdk: '36' }, 'dfroot').canExecute).toBe(false);
  });
});

describe('relatórios e importação', () => {
  it('serializa somente campos conhecidos e informa que nada foi executado', () => {
    const report = createDeviceReport(E2S_TEST_DEVICE, 'manual', new Date('2026-10-25T12:00:00Z'));
    const output = serializeReport(report);
    expect(output).toContain('galaxy-root-explore/device-report-v1');
    expect(output).toContain('não executa root, exploit ou escrita');
    expect(report.evaluations.every((evaluation) => !evaluation.canExecute)).toBe(true);
  });

  it('descarta IMEI, serial e campos desconhecidos de um JSON importado', () => {
    const device = parseDeviceImport(JSON.stringify({
      model: 'SM-S926B',
      codename: 'e2s',
      sdk: 37,
      imei: '000000000000000',
      serial: 'secret',
      nested: { private: true },
    }));
    expect(device.model).toBe('SM-S926B');
    expect(device.sdk).toBe('37');
    expect(Object.keys(device)).not.toContain('imei');
    expect(Object.keys(device)).not.toContain('serial');
    expect(Object.keys(device)).not.toContain('nested');
  });

  it('aceita o envelope de relatório exportado', () => {
    const report = createDeviceReport(E2S_TEST_DEVICE, 'adb');
    const imported = parseDeviceImport(serializeReport(report));
    expect(imported).toEqual(E2S_TEST_DEVICE);
  });

  it('rejeita JSON inválido ou sem dados reconhecidos', () => {
    expect(() => parseDeviceImport('{')).toThrow('JSON válido');
    expect(() => parseDeviceImport('{"hello":"world"}')).toThrow('Nenhum campo');
  });
});
