import { describe, expect, it } from 'vitest';
import type { DeviceInfo } from '../types';
import { evaluateDevice, evaluateMethodById } from './compatibility';
import { EMPTY_DEVICE, getDeviceCompleteness, isS21FeExynos, normalizeModel, S21_FE_EXYNOS_BASE } from './device';
import { createDeviceReport, parseDeviceImport, serializeReport } from './report';

const EXYNOS_TEST_DEVICE: DeviceInfo = {
  model: 'SM-G990E',
  codename: 'r9s',
  soc: 'Exynos 2100',
  androidRelease: '16',
  sdk: '36',
  securityPatch: '2026-01-01',
  buildId: 'TEST_BUILD',
  firmware: 'G990EXXSTEST1',
  buildFingerprint: 'samsung/r9s-test/r9s:16/TEST_BUILD/G990EXXSTEST1:user/release-keys',
  kernelRelease: '5.4.0-test-abG990EXXSTEST1',
  kernelVersion: 'Linux version 5.4.0-test (test@localhost) #1 SMP PREEMPT',
  abi: 'arm64-v8a',
  bootloader: 'locked',
};

describe('identidade do aparelho', () => {
  it('normaliza variante DS sem transformar G990E em G990B', () => {
    expect(normalizeModel(' sm-g990e/ds ')).toBe('SM-G990E');
    expect(normalizeModel('SM-G990B')).not.toBe(normalizeModel('SM-G990E'));
  });

  it('reconhece somente modelo e codinome Exynos como alvo inicial', () => {
    expect(isS21FeExynos(S21_FE_EXYNOS_BASE)).toBe(true);
    expect(isS21FeExynos({ ...S21_FE_EXYNOS_BASE, model: 'SM-G990B', codename: 'r9q' })).toBe(false);
  });

  it('marca o perfil-base como parcial', () => {
    expect(getDeviceCompleteness(S21_FE_EXYNOS_BASE).percent).toBeLessThan(100);
  });
});

describe('avaliação fail-closed', () => {
  it('exige diagnóstico quando não há modelo', () => {
    for (const evaluation of evaluateDevice(EMPTY_DEVICE)) {
      expect(evaluation.status).toBe('needs-data');
      expect(evaluation.canExecute).toBe(false);
    }
  });

  it('mantém DFRoot em pesquisa para um r9s sem alvo validado', () => {
    const result = evaluateMethodById(EXYNOS_TEST_DEVICE, 'dfroot');
    expect(result.status).toBe('research');
    expect(result.matchedTarget).toBeUndefined();
    expect(result.canExecute).toBe(false);
  });

  it('não considera GhostLock compatível com o Exynos', () => {
    const result = evaluateMethodById(EXYNOS_TEST_DEVICE, 'ghostlock');
    expect(result.status).toBe('unsupported');
    expect(result.reason).toContain('r9q');
    expect(result.canExecute).toBe(false);
  });

  it('trata Magisk como procedimento manual, nunca como execução automática', () => {
    const result = evaluateMethodById(EXYNOS_TEST_DEVICE, 'magisk');
    expect(result.status).toBe('manual');
    expect(result.canExecute).toBe(false);
  });

  it('não sugere a rota Magisk enquanto firmware ou bootloader estiverem pendentes', () => {
    const result = evaluateMethodById(S21_FE_EXYNOS_BASE, 'magisk');
    expect(result.status).toBe('needs-data');
    expect(result.canExecute).toBe(false);
  });

  it('não reutiliza a rota Exynos para o modelo Snapdragon', () => {
    const snapdragon = { ...EXYNOS_TEST_DEVICE, model: 'SM-G990B', codename: 'r9q', soc: 'Snapdragon 888' };
    expect(evaluateMethodById(snapdragon, 'dfroot').status).toBe('unsupported');
    expect(evaluateMethodById(snapdragon, 'magisk').status).toBe('unsupported');
  });

  it('não libera um perfil aproximado', () => {
    for (const evaluation of evaluateDevice(EXYNOS_TEST_DEVICE)) {
      expect(evaluation.canExecute).toBe(false);
    }
  });

  it('libera somente o alvo HZH4 exato como derivado experimental', () => {
    const exact: DeviceInfo = {
      ...EXYNOS_TEST_DEVICE,
      androidRelease: '16',
      sdk: '36',
      securityPatch: '2026-08-05',
      firmware: 'G990EXXSOHZH4',
      buildFingerprint: 'samsung/r9sxxx/r9s:16/TEST/G990EXXSOHZH4:user/release-keys',
      kernelRelease: '5.4.242-32179049-abG990EXXSOHZH4',
    };
    const result = evaluateMethodById(exact, 'dfroot');
    expect(result.status).toBe('ready');
    expect(result.canExecute).toBe(true);
    expect(result.matchedTarget?.verification).toBe('experimental-derived');
    expect(evaluateMethodById({ ...exact, kernelRelease: '5.4.242-other' }, 'dfroot').canExecute).toBe(false);
    expect(evaluateMethodById({ ...exact, firmware: 'G990EXXSIGYI3' }, 'dfroot').canExecute).toBe(false);
    expect(evaluateMethodById({ ...exact, securityPatch: '2026-09-05' }, 'dfroot').canExecute).toBe(false);
    expect(evaluateMethodById({ ...exact, androidRelease: '15', sdk: '35' }, 'dfroot').canExecute).toBe(false);
    expect(evaluateMethodById({ ...exact, abi: 'armeabi-v7a' }, 'dfroot').canExecute).toBe(false);
  });
});

describe('relatórios e importação', () => {
  it('serializa somente campos conhecidos e informa que nada foi executado', () => {
    const report = createDeviceReport(EXYNOS_TEST_DEVICE, 'manual', new Date('2026-10-25T12:00:00Z'));
    const output = serializeReport(report);
    expect(output).toContain('galaxy-root-explore/device-report-v1');
    expect(output).toContain('não executa root, exploit ou escrita');
    expect(report.evaluations.every((evaluation) => !evaluation.canExecute)).toBe(true);
  });

  it('descarta IMEI, serial e campos desconhecidos de um JSON importado', () => {
    const device = parseDeviceImport(JSON.stringify({
      model: 'SM-G990E',
      codename: 'r9s',
      sdk: 36,
      imei: '000000000000000',
      serial: 'secret',
      nested: { private: true },
    }));
    expect(device.model).toBe('SM-G990E');
    expect(device.sdk).toBe('36');
    expect(Object.keys(device)).not.toContain('imei');
    expect(Object.keys(device)).not.toContain('serial');
    expect(Object.keys(device)).not.toContain('nested');
  });

  it('aceita o envelope de relatório exportado', () => {
    const report = createDeviceReport(EXYNOS_TEST_DEVICE, 'adb');
    const imported = parseDeviceImport(serializeReport(report));
    expect(imported).toEqual(EXYNOS_TEST_DEVICE);
  });

  it('rejeita JSON inválido ou sem dados reconhecidos', () => {
    expect(() => parseDeviceImport('{')).toThrow('JSON válido');
    expect(() => parseDeviceImport('{"hello":"world"}')).toThrow('Nenhum campo');
  });
});
