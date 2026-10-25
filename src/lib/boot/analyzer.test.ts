import { describe, expect, it } from 'vitest';
import { analyzeBootImage, BootAnalysisError, parseBootImage, redactCmdline } from './analyzer';

const encoder = new TextEncoder();
const align = (value: number, page = 4096) => Math.ceil(value / page) * page;

function write(view: DataView, offset: number, value: number) {
  view.setUint32(offset, value, true);
}

function text(bytes: Uint8Array, offset: number, value: string) {
  bytes.set(encoder.encode(value), offset);
}

function osField(major = 16, minor = 0, patch = 0, year = 2026, month = 10) {
  return (major << 25) | (minor << 18) | (patch << 11) | ((year - 2000) << 4) | month;
}

function makeV3(options: {
  version?: 3 | 4;
  cmdline?: string;
  kernelVersion?: string;
  kernelSize?: number;
  ramdiskSize?: number;
  signatureSize?: number;
  gzip?: boolean;
} = {}): ArrayBuffer {
  const version = options.version ?? 3;
  const kernelSize = options.kernelSize ?? 512;
  const ramdiskSize = options.ramdiskSize ?? 256;
  const signatureSize = options.signatureSize ?? (version === 4 ? 64 : 0);
  const ramdiskOffset = align(4096 + kernelSize);
  const signatureOffset = align(ramdiskOffset + ramdiskSize);
  const size = version === 4 ? signatureOffset + signatureSize : ramdiskOffset + ramdiskSize;
  const buffer = new ArrayBuffer(size);
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  text(bytes, 0, 'ANDROID!');
  write(view, 8, kernelSize);
  write(view, 12, ramdiskSize);
  write(view, 16, osField());
  write(view, 20, version === 3 ? 1580 : 1584);
  write(view, 40, version);
  text(bytes, 44, options.cmdline ?? 'androidboot.hardware=exynos2100 androidboot.selinux=enforcing');
  if (version === 4) write(view, 1580, signatureSize);
  if (options.kernelVersion) text(bytes, 4096, options.kernelVersion);
  if (options.gzip) bytes.set([0x1f, 0x8b], 4096);
  return buffer;
}

function makeV2(pageSize = 4096): ArrayBuffer {
  const kernelSize = 100;
  const ramdiskSize = 100;
  const dtbSize = 64;
  const ramdiskOffset = align(pageSize + kernelSize, pageSize);
  const secondOffset = align(ramdiskOffset + ramdiskSize, pageSize);
  const buffer = new ArrayBuffer(secondOffset + dtbSize);
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  text(bytes, 0, 'ANDROID!');
  write(view, 8, kernelSize);
  write(view, 16, ramdiskSize);
  write(view, 36, pageSize);
  write(view, 40, 2);
  write(view, 44, osField(12, 0, 0, 2023, 8));
  write(view, 1648, dtbSize);
  text(bytes, 48, 'r9s');
  text(bytes, 64, 'androidboot.hardware=exynos2100');
  return buffer;
}

describe('parser de Android boot image', () => {
  it('interpreta v3, OS, patch e segmentos alinhados', () => {
    const image = parseBootImage(makeV3());
    expect(image.headerVersion).toBe(3);
    expect(image.pageSize).toBe(4096);
    expect(image.osVersion).toBe('16.0.0');
    expect(image.securityPatch).toBe('2026-10');
    expect(image.segments.map((segment) => segment.name)).toEqual(['kernel', 'ramdisk']);
    expect(image.segments[0].offset).toBe(4096);
    expect(image.segments[1].offset).toBe(8192);
  });

  it('interpreta v2 e localiza DTB sem confundir cabeçalho', () => {
    const image = parseBootImage(makeV2());
    expect(image.headerVersion).toBe(2);
    expect(image.boardName).toBe('r9s');
    expect(image.segments.map((segment) => segment.name)).toEqual(['kernel', 'ramdisk', 'dtb']);
    expect(image.osVersion).toBe('12.0.0');
  });

  it('inclui assinatura em imagens v4', () => {
    const image = parseBootImage(makeV3({ version: 4 }));
    expect(image.headerSize).toBe(1584);
    expect(image.segments.at(-1)).toMatchObject({ name: 'signature', size: 64 });
  });

  it('rejeita página inválida e segmentos truncados', () => {
    expect(() => parseBootImage(makeV2(1234))).toThrow('Tamanho de página inválido');
    const truncated = makeV3().slice(0, 4096 + 100);
    expect(() => parseBootImage(truncated)).toThrow('ultrapassa o tamanho do arquivo');
  });

  it('explica quando o arquivo é LZ4 ou não é Android boot', () => {
    const lz4 = new ArrayBuffer(1660);
    new Uint8Array(lz4).set([0x04, 0x22, 0x4d, 0x18]);
    expect(() => parseBootImage(lz4)).toThrow('Extraia boot.img.lz4');
    expect(() => parseBootImage(new ArrayBuffer(1660))).toThrow('ANDROID!');
  });
});

describe('análise local de hardening', () => {
  it('calcula hash, encontra kernel comprimido e emite relatório limitado', async () => {
    const report = await analyzeBootImage(makeV3({ gzip: true }), 'boot.img');
    expect(report.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(report.image.segments[0].compression).toBe('gzip');
    expect(report.kernelVersion).toBe('');
    expect(report.profile.status).toBe('review');
    expect(report.findings.some((finding) => finding.id === 'cve-limit')).toBe(true);
    expect(report.notice).toContain('Nenhum código da imagem foi executado');
  });

  it('reconhece kernel 5.4 e Exynos como indícios, não certificação', async () => {
    const report = await analyzeBootImage(makeV3({ kernelVersion: 'Linux version 5.4.242-test (builder@localhost) #1 SMP' }), 'boot.img');
    expect(report.kernelVersion).toContain('5.4.242-test');
    expect(report.profile.status).toBe('consistent');
    expect(report.profile.title).toContain('não certificação');
  });

  it('sinaliza flags inseguras sem chamar isso de exploit', async () => {
    const report = await analyzeBootImage(makeV3({ cmdline: 'androidboot.selinux=permissive ro.debuggable=1 androidboot.serialno=SECRET' }), 'boot.img');
    expect(report.findings.filter((finding) => finding.severity === 'critical')).toHaveLength(2);
    expect(report.image.cmdline).toContain('androidboot.serialno=[REMOVIDO]');
    expect(JSON.stringify(report)).not.toContain('SECRET');
  });

  it('marca conflito de hardware e kernel com o perfil r9s', async () => {
    const report = await analyzeBootImage(makeV3({ cmdline: 'androidboot.hardware=sm8350', kernelVersion: 'Linux version 6.1.0-test' }), 'boot.img');
    expect(report.profile.status).toBe('conflict');
  });

  it('sanitiza nome do arquivo e redige identificadores na cmdline', async () => {
    expect(redactCmdline('foo=1 androidboot.imei=private uuid=private bar=2')).toBe('foo=1 androidboot.imei=[REMOVIDO] uuid=[REMOVIDO] bar=2');
    const report = await analyzeBootImage(makeV3(), '../boot\n.img');
    expect(report.fileName).not.toMatch(/[\\/]/);
    expect(report.fileName).not.toContain('\n');
  });

  it('respeita o limite de tamanho antes da análise', async () => {
    await expect(analyzeBootImage(new ArrayBuffer(129 * 1024 * 1024), 'huge.img')).rejects.toThrow(BootAnalysisError);
  });
});
