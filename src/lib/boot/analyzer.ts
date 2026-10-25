import type {
  BootAnalysisProgress,
  BootAnalysisReport,
  BootFinding,
  BootProfileEvaluation,
  BootSegment,
  ParsedBootImage,
} from './types';

export const MAX_BOOT_IMAGE_SIZE = 128 * 1024 * 1024;
const BOOT_MAGIC = 'ANDROID!';
const HEADER_SIZES = [1632, 1648, 1660, 1580, 1584];
const VALID_PAGE_SIZES = new Set([1024, 2048, 4096, 8192, 16384]);
const textDecoder = new TextDecoder('utf-8', { fatal: false });

export class BootAnalysisError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BootAnalysisError';
  }
}

function u32(view: DataView, offset: number): number {
  if (offset < 0 || offset + 4 > view.byteLength) throw new BootAnalysisError('Cabeçalho truncado.');
  return view.getUint32(offset, true);
}

function decodeCString(bytes: Uint8Array, offset: number, length: number): string {
  if (offset + length > bytes.byteLength) return '';
  const end = bytes.indexOf(0, offset);
  const boundedEnd = end >= offset && end < offset + length ? end : offset + length;
  return textDecoder.decode(bytes.subarray(offset, boundedEnd)).replace(/[\u0000-\u001F\u007F]/g, ' ').trim();
}

function alignUp(value: number, pageSize: number): number {
  return Math.ceil(value / pageSize) * pageSize;
}

function hex(value: number): string {
  return `0x${value.toString(16).toUpperCase().padStart(8, '0')}`;
}

function decodeOsVersion(value: number): { osVersion: string; securityPatch: string } {
  if (value === 0) return { osVersion: '', securityPatch: '' };
  const major = (value >> 25) & 0x7f;
  const minor = (value >> 18) & 0x7f;
  const patch = (value >> 11) & 0x7f;
  const year = 2000 + ((value >> 4) & 0x7f);
  const month = value & 0x0f;
  return {
    osVersion: `${major}.${minor}.${patch}`,
    securityPatch: month >= 1 && month <= 12 ? `${year}-${String(month).padStart(2, '0')}` : '',
  };
}

export function redactCmdline(cmdline: string): string {
  return cmdline
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => {
      const separator = token.indexOf('=');
      const key = separator >= 0 ? token.slice(0, separator) : token;
      if (/(serial|imei|device.?id|guid|uuid)/i.test(key)) {
        return separator >= 0 ? `${key}=[REMOVIDO]` : '[REMOVIDO]';
      }
      return token;
    })
    .join(' ');
}

function compressionAt(bytes: Uint8Array, offset: number, kind: BootSegment['name']): string {
  if (offset < 0 || offset >= bytes.byteLength) return 'vazio';
  const at = (index: number) => bytes[offset + index] ?? -1;
  if (at(0) === 0x1f && at(1) === 0x8b) return 'gzip';
  if (at(0) === 0xfd && at(1) === 0x37 && at(2) === 0x7a && at(3) === 0x58) return 'xz';
  if (at(0) === 0x28 && at(1) === 0xb5 && at(2) === 0x2f && at(3) === 0xfd) return 'zstd';
  if (at(0) === 0x04 && at(1) === 0x22 && at(2) === 0x4d && at(3) === 0x18) return 'lz4';
  if (at(0) === 0x02 && at(1) === 0x21 && at(2) === 0x4c && at(3) === 0x18) return 'lz4-legacy';
  if (at(0) === 0x42 && at(1) === 0x5a && at(2) === 0x68) return 'bzip2';
  if (kind === 'ramdisk' && at(0) === 0x30 && at(1) === 0x37 && at(2) === 0x30 && at(3) === 0x37 && at(4) === 0x30 && at(5) === 0x31) return 'cpio';
  if (kind === 'kernel' && offset + 0x3c <= bytes.byteLength && textDecoder.decode(bytes.subarray(offset + 0x38, offset + 0x3c)) === 'ARMd') return 'ARM64 Image';
  return 'desconhecido';
}

function createSegment(bytes: Uint8Array, name: BootSegment['name'], offset: number, size: number): BootSegment {
  const end = offset + size;
  if (!Number.isSafeInteger(end) || offset < 0 || size < 0 || end > bytes.byteLength) {
    throw new BootAnalysisError(`O segmento ${name} ultrapassa o tamanho do arquivo. A imagem pode estar truncada.`);
  }
  return { name, offset, size, end, compression: size ? compressionAt(bytes, offset, name) : 'vazio' };
}

export function parseBootImage(buffer: ArrayBuffer): ParsedBootImage {
  if (buffer.byteLength < 1660) throw new BootAnalysisError('O arquivo é pequeno demais para um boot.img Android.');
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const magic = textDecoder.decode(bytes.subarray(0, 8));
  if (magic !== BOOT_MAGIC) {
    const lz4 = (bytes[0] === 0x04 && bytes[1] === 0x22 && bytes[2] === 0x4d && bytes[3] === 0x18) || (bytes[0] === 0x02 && bytes[1] === 0x21 && bytes[2] === 0x4c && bytes[3] === 0x18);
    if (lz4) throw new BootAnalysisError('Este arquivo está comprimido em LZ4. Extraia boot.img.lz4 para obter o boot.img bruto antes de importar.');
    throw new BootAnalysisError('Assinatura ANDROID! não encontrada. Selecione um boot.img bruto, não um AP.tar, ZIP ou imagem comprimida.');
  }

  const headerVersion = u32(view, 40);
  if (headerVersion > 4) throw new BootAnalysisError(`Versão de cabeçalho ${headerVersion} não suportada. Esta versão analisa Android boot v0–v4.`);
  const headerSize = HEADER_SIZES[headerVersion];
  const segments: BootSegment[] = [];
  let pageSize: number;
  let osVersionField: number;
  let boardName = '';
  let cmdline = '';
  let kernelAddress: string | undefined;
  let ramdiskAddress: string | undefined;

  if (headerVersion <= 2) {
    pageSize = u32(view, 36);
    if (!VALID_PAGE_SIZES.has(pageSize)) throw new BootAnalysisError(`Tamanho de página inválido: ${pageSize}.`);
    const kernelSize = u32(view, 8);
    const ramdiskSize = u32(view, 16);
    const secondSize = u32(view, 24);
    osVersionField = u32(view, 44);
    boardName = decodeCString(bytes, 48, 16);
    cmdline = `${decodeCString(bytes, 64, 512)} ${decodeCString(bytes, 608, 1024)}`.trim();
    kernelAddress = hex(u32(view, 12));
    ramdiskAddress = hex(u32(view, 20));

    const kernelOffset = pageSize;
    const ramdiskOffset = alignUp(kernelOffset + kernelSize, pageSize);
    const secondOffset = alignUp(ramdiskOffset + ramdiskSize, pageSize);
    segments.push(createSegment(bytes, 'kernel', kernelOffset, kernelSize));
    segments.push(createSegment(bytes, 'ramdisk', ramdiskOffset, ramdiskSize));
    if (secondSize) segments.push(createSegment(bytes, 'second', secondOffset, secondSize));
    if (headerVersion === 2) {
      const dtbSize = u32(view, 1648);
      const dtbOffset = alignUp(secondOffset + secondSize, pageSize);
      if (dtbSize) segments.push(createSegment(bytes, 'dtb', dtbOffset, dtbSize));
    }
  } else {
    pageSize = 4096;
    osVersionField = u32(view, 16);
    const declaredHeaderSize = u32(view, 20);
    if (declaredHeaderSize !== headerSize) {
      throw new BootAnalysisError(`Cabeçalho v${headerVersion} declara ${declaredHeaderSize} bytes; esperado ${headerSize}.`);
    }
    const kernelSize = u32(view, 8);
    const ramdiskSize = u32(view, 12);
    cmdline = decodeCString(bytes, 44, 1536);
    const kernelOffset = pageSize;
    const ramdiskOffset = alignUp(kernelOffset + kernelSize, pageSize);
    segments.push(createSegment(bytes, 'kernel', kernelOffset, kernelSize));
    segments.push(createSegment(bytes, 'ramdisk', ramdiskOffset, ramdiskSize));
    if (headerVersion === 4) {
      const signatureSize = u32(view, 1580);
      const signatureOffset = alignUp(ramdiskOffset + ramdiskSize, pageSize);
      if (signatureSize) segments.push(createSegment(bytes, 'signature', signatureOffset, signatureSize));
    }
  }

  return {
    headerVersion,
    headerSize,
    pageSize,
    ...decodeOsVersion(osVersionField),
    boardName,
    cmdline: redactCmdline(cmdline),
    kernelAddress,
    ramdiskAddress,
    segments,
  };
}

function findLinuxVersion(bytes: Uint8Array, segment?: BootSegment): string {
  if (!segment?.size) return '';
  const needle = new TextEncoder().encode('Linux version ');
  const end = Math.min(segment.end - needle.length, bytes.byteLength - 256);
  outer: for (let index = segment.offset; index <= end; index += 1) {
    for (let n = 0; n < needle.length; n += 1) {
      if (bytes[index + n] !== needle[n]) continue outer;
    }
    let length = 0;
    while (length < 256 && index + length < segment.end) {
      const value = bytes[index + length];
      if (value === 0 || value === 10 || value === 13) break;
      if (value < 32 || value > 126) break;
      length += 1;
    }
    return textDecoder.decode(bytes.subarray(index, index + length));
  }
  return '';
}

function evaluateProfile(image: ParsedBootImage, kernelVersion: string): BootProfileEvaluation {
  const reasons: string[] = [];
  let conflict = false;
  let evidence = 0;

  if (image.headerVersion >= 3) {
    reasons.push(`Cabeçalho v${image.headerVersion} é compatível com a família de referência.`);
    evidence += 1;
  } else {
    reasons.push('Cabeçalho v0–v2 exige comparação com a firmware oficial do r9s.');
  }

  const kernelMatches = /Linux version 5\.4[.\s-]/.test(kernelVersion);
  if (kernelMatches) {
    reasons.push('A linha de kernel 5.4 corresponde à referência do S21 FE.');
    evidence += 1;
  } else if (kernelVersion) {
    reasons.push('A linha de kernel encontrada difere da referência 5.4; revise a origem da imagem.');
    conflict = true;
  } else {
    reasons.push('Kernel comprimido: a versão não pôde ser confirmada sem descompressão.');
  }

  const hardware = image.cmdline.match(/androidboot\.hardware=([^\s]+)/)?.[1]?.toLowerCase();
  if (hardware === 'exynos2100') {
    reasons.push('A cmdline declara Exynos 2100.');
    evidence += 1;
  } else if (hardware) {
    reasons.push(`A cmdline declara hardware ${hardware}, não exynos2100.`);
    conflict = true;
  } else {
    reasons.push('A cmdline não identifica o hardware; boot.img sozinho não comprova o modelo.');
  }

  return {
    profileId: 'sm-g990e-r9s',
    status: conflict ? 'conflict' : evidence >= 2 && kernelMatches ? 'consistent' : 'review',
    title: conflict ? 'Conflito com o perfil r9s' : evidence >= 2 && kernelMatches ? 'Indícios consistentes, não certificação' : 'Revisão manual necessária',
    reasons,
  };
}

function evaluateHardening(image: ParsedBootImage): BootFinding[] {
  const findings: BootFinding[] = [];
  const tokens = new Set(image.cmdline.split(/\s+/).filter(Boolean));
  const insecure = [
    { keys: ['androidboot.selinux=permissive', 'selinux=0', 'enforcing=0'], id: 'selinux', title: 'SELinux permissivo na cmdline', description: 'Uma flag de enfraquecimento de SELinux foi encontrada. Isso altera a superfície de segurança e merece revisão da origem da imagem.' },
    { keys: ['ro.debuggable=1', 'androidboot.debuggable=1'], id: 'debuggable', title: 'Build potencialmente depurável', description: 'A cmdline contém uma flag de depuração. O valor real do sistema precisa ser confirmado separadamente.' },
    { keys: ['ro.secure=0'], id: 'secure', title: 'Flag ro.secure=0', description: 'A cmdline contém uma configuração insegura. Não execute essa imagem fora de um ambiente autorizado e recuperável.' },
  ];

  for (const rule of insecure) {
    const evidence = rule.keys.find((key) => tokens.has(key));
    if (evidence) findings.push({ id: rule.id, severity: 'critical', title: rule.title, description: rule.description, evidence });
  }
  if (!findings.length) {
    findings.push({ id: 'cmdline-baseline', severity: 'pass', title: 'Nenhuma flag insegura conhecida na cmdline', description: 'Foram verificadas apenas flags específicas de SELinux e depuração. Isso não comprova que a imagem seja segura.' });
  }
  findings.push({ id: 'structure', severity: 'pass', title: 'Estrutura e limites validados', description: 'Os segmentos declarados estão dentro do arquivo e o cabeçalho Android é reconhecido.' });
  findings.push({ id: 'cve-limit', severity: 'info', title: 'Nenhum CVE é confirmado por esta etapa', description: 'Versão de kernel e cmdline não bastam para afirmar vulnerabilidade. Configuração, backports Samsung e mitigações precisam ser analisados.' });
  return findings;
}

function toHex(digest: ArrayBuffer): string {
  return Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, '0')).join('');
}

export async function analyzeBootImage(
  buffer: ArrayBuffer,
  fileName: string,
  onProgress: (progress: BootAnalysisProgress) => void = () => undefined,
  now = new Date(),
): Promise<BootAnalysisReport> {
  if (buffer.byteLength === 0) throw new BootAnalysisError('O arquivo está vazio.');
  if (buffer.byteLength > MAX_BOOT_IMAGE_SIZE) throw new BootAnalysisError('O arquivo excede o limite de 128 MiB para análise local.');

  onProgress({ stage: 'hashing', label: 'Calculando SHA-256 localmente', percent: 20 });
  if (!globalThis.crypto?.subtle) throw new BootAnalysisError('Web Crypto não está disponível neste WebView/navegador. Atualize-o para calcular o hash localmente.');
  const sha256 = toHex(await globalThis.crypto.subtle.digest('SHA-256', buffer));
  onProgress({ stage: 'header', label: 'Interpretando cabeçalho e segmentos', percent: 50 });
  const image = parseBootImage(buffer);
  const kernelVersion = findLinuxVersion(new Uint8Array(buffer), image.segments.find((segment) => segment.name === 'kernel'));
  onProgress({ stage: 'hardening', label: 'Verificando perfil e flags de hardening', percent: 82 });
  const report: BootAnalysisReport = {
    schema: 'galaxy-root-explore/boot-analysis-v1',
    createdAt: now.toISOString(),
    fileName: fileName.replace(/[\\/\u0000-\u001F\u007F]/g, '_').slice(0, 255),
    fileSize: buffer.byteLength,
    sha256,
    image,
    kernelVersion,
    findings: evaluateHardening(image),
    profile: evaluateProfile(image, kernelVersion),
    notice: 'Análise estática local. Nenhum código da imagem foi executado e nenhuma vulnerabilidade é confirmada ou descartada por este relatório.',
  };
  onProgress({ stage: 'done', label: 'Análise concluída', percent: 100 });
  return report;
}
