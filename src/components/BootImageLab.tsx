import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronRight,
  Clipboard,
  Cpu,
  Download,
  FileCheck2,
  FileUp,
  Fingerprint,
  HardDrive,
  Info,
  LoaderCircle,
  LockKeyhole,
  Microchip,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import { MAX_BOOT_IMAGE_SIZE } from '../lib/boot/analyzer';
import { BootWorkerClient } from '../lib/boot/client';
import type { BootAnalysisProgress, BootAnalysisReport, BootFindingSeverity } from '../lib/boot/types';

function formatBytes(value: number): string {
  if (!value) return '0 B';
  const units = ['B', 'KiB', 'MiB', 'GiB'];
  const index = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1);
  return `${(value / 1024 ** index).toFixed(index ? 1 : 0)} ${units[index]}`;
}

function offset(value: number): string {
  return `0x${value.toString(16).toUpperCase().padStart(8, '0')}`;
}

function FindingIcon({ severity }: { severity: BootFindingSeverity }) {
  if (severity === 'critical') return <ShieldAlert size={18} />;
  if (severity === 'warning') return <AlertTriangle size={18} />;
  if (severity === 'pass') return <CheckCircle2 size={18} />;
  return <Info size={18} />;
}

export function BootImageLab({ onNotify }: { onNotify: (message: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const clientRef = useRef<BootWorkerClient | null>(null);
  const analysisId = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<{ name: string; size: number } | null>(null);
  const [progress, setProgress] = useState<BootAnalysisProgress | null>(null);
  const [report, setReport] = useState<BootAnalysisReport | null>(null);
  const [error, setError] = useState('');

  useEffect(() => () => {
    analysisId.current += 1;
    clientRef.current?.cancel();
  }, []);

  const analyze = (selected: File) => {
    setError('');
    setReport(null);
    if (selected.size > MAX_BOOT_IMAGE_SIZE) {
      setError('O arquivo excede 128 MiB. Extraia somente o boot.img bruto da firmware.');
      return;
    }
    const id = ++analysisId.current;
    clientRef.current?.cancel();
    const client = new BootWorkerClient();
    clientRef.current = client;
    setFile({ name: selected.name, size: selected.size });
    setBusy(true);
    setProgress({ stage: 'reading', label: 'Preparando sandbox local', percent: 0 });

    client.analyze(selected, setProgress)
      .then((result) => {
        if (id !== analysisId.current) return;
        setReport(result);
        onNotify('boot.img analisado localmente. Nenhum código foi executado.');
      })
      .catch((reason: unknown) => {
        if (id !== analysisId.current) return;
        setError(reason instanceof Error ? reason.message : 'Não foi possível analisar o arquivo.');
      })
      .finally(() => {
        if (id === analysisId.current) setBusy(false);
      });
  };

  const selectFile = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0];
    if (selected) analyze(selected);
    event.target.value = '';
  };

  const dropFile = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    const selected = event.dataTransfer.files?.[0];
    if (selected) analyze(selected);
  };

  const reset = () => {
    analysisId.current += 1;
    clientRef.current?.cancel();
    setBusy(false);
    setFile(null);
    setProgress(null);
    setReport(null);
    setError('');
  };

  const exportReport = () => {
    if (!report) return;
    const url = URL.createObjectURL(new Blob([`${JSON.stringify(report, null, 2)}\n`], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'boot-analysis-sm-g990e.json';
    anchor.click();
    URL.revokeObjectURL(url);
    onNotify('Relatório do Boot Lab exportado sem o arquivo original.');
  };

  const copyHash = async () => {
    if (!report) return;
    try {
      await navigator.clipboard.writeText(report.sha256);
      onNotify('SHA-256 copiado.');
    } catch {
      onNotify(report.sha256);
    }
  };

  return (
    <div className="bootlab-layout">
      <div className="bootlab-main">
        {!file && (
          <div
            className={`boot-dropzone ${dragging ? 'is-dragging' : ''} ${error ? 'has-error' : ''}`}
            onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={dropFile}
          >
            <div className="boot-dropzone__halo" aria-hidden="true"><i /><i /><i /></div>
            <span className="boot-dropzone__icon"><FileUp size={30} strokeWidth={1.5} /></span>
            <div className="eyebrow">ENTRADA ISOLADA · MÁX. 128 MIB</div>
            <h2>Solte seu <em>boot.img</em> aqui</h2>
            <p>O arquivo permanece neste dispositivo. A sandbox lê bytes e metadados, sem inicializar ou modificar a imagem.</p>
            <button className="button button--primary" type="button" onClick={() => inputRef.current?.click()}><ScanSearch size={18} /> Selecionar boot.img</button>
            <span className="boot-dropzone__format"><Check size={13} /> ANDROID! v0–v4 <i /> LZ4 precisa ser extraído antes</span>
          </div>
        )}

        {file && busy && (
          <section className="analysis-progress glass-card">
            <div className="analysis-progress__icon"><LoaderCircle size={27} className="spin" /></div>
            <div className="eyebrow">SANDBOX EM EXECUÇÃO</div>
            <h2>{progress?.label ?? 'Preparando análise'}</h2>
            <p>{file.name} <span>·</span> {formatBytes(file.size)}</p>
            <div className="analysis-progress__bar"><i style={{ width: `${progress?.percent ?? 0}%` }} /></div>
            <div className="analysis-progress__meta"><span>{progress?.stage ?? 'reading'}</span><strong>{progress?.percent ?? 0}%</strong></div>
            <button className="button button--ghost" type="button" onClick={reset}><X size={16} /> Cancelar análise</button>
          </section>
        )}

        {error && (
          <div className="lab-error" role="alert"><ShieldAlert size={20} /><div><strong>Não foi possível concluir</strong><p>{error}</p></div><button type="button" onClick={reset} aria-label="Escolher outra imagem"><X size={17} /></button></div>
        )}

        {report && !busy && (
          <div className="boot-result">
            <section className="analyzed-file glass-card">
              <div className="analyzed-file__icon"><FileCheck2 size={25} /></div>
              <div className="analyzed-file__name"><div className="eyebrow">IMAGEM ANALISADA</div><h2>{report.fileName}</h2><p>{formatBytes(report.fileSize)} · Android boot v{report.image.headerVersion}</p></div>
              <span className="local-seal"><LockKeyhole size={13} /> LOCAL</span>
              <div className="analyzed-file__actions">
                <button className="button button--secondary" type="button" onClick={exportReport}><Download size={16} /> Exportar relatório</button>
                <button className="button button--ghost" type="button" onClick={reset}>Nova imagem</button>
              </div>
            </section>

            <div className="boot-metrics">
              <div><span><HardDrive size={15} /> Cabeçalho</span><strong>v{report.image.headerVersion}</strong><small>{report.image.headerSize} bytes</small></div>
              <div><span><Microchip size={15} /> Página</span><strong>{report.image.pageSize}</strong><small>bytes</small></div>
              <div><span><Cpu size={15} /> Kernel</span><strong>{formatBytes(report.image.segments.find((item) => item.name === 'kernel')?.size ?? 0)}</strong><small>{report.image.segments.find((item) => item.name === 'kernel')?.compression}</small></div>
              <div><span><FileBoxIcon /> Ramdisk</span><strong>{formatBytes(report.image.segments.find((item) => item.name === 'ramdisk')?.size ?? 0)}</strong><small>{report.image.segments.find((item) => item.name === 'ramdisk')?.compression}</small></div>
            </div>

            <section className={`profile-verdict profile-verdict--${report.profile.status}`}>
              <div className="profile-verdict__icon">{report.profile.status === 'conflict' ? <ShieldAlert size={23} /> : report.profile.status === 'consistent' ? <ShieldCheck size={23} /> : <ScanSearch size={23} />}</div>
              <div><div className="eyebrow">PERFIL SM-G990E / R9S</div><h2>{report.profile.title}</h2><ul>{report.profile.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul></div>
            </section>

            <div className="boot-detail-grid">
              <section className="glass-card findings-card">
                <div className="card-heading"><div><div className="eyebrow">HARDENING</div><h2>Achados da análise</h2></div><span>{report.findings.length}</span></div>
                <div className="finding-list">
                  {report.findings.map((finding) => (
                    <article key={finding.id} className={`finding finding--${finding.severity}`}>
                      <FindingIcon severity={finding.severity} />
                      <div><h3>{finding.title}</h3><p>{finding.description}</p>{finding.evidence && <code>{finding.evidence}</code>}</div>
                    </article>
                  ))}
                </div>
              </section>

              <section className="glass-card hash-card">
                <div className="card-heading"><div><div className="eyebrow">INTEGRIDADE</div><h2>SHA-256</h2></div><Fingerprint size={19} /></div>
                <code>{report.sha256}</code>
                <button className="text-link" type="button" onClick={copyHash}><Clipboard size={14} /> Copiar hash completo</button>
                <div className="hash-card__software"><span>Versão declarada</span><strong>{report.image.osVersion || 'Não identificada'}</strong><span>Patch declarado</span><strong>{report.image.securityPatch || 'Não identificado'}</strong></div>
              </section>
            </div>

            <section className="glass-card segment-card">
              <div className="card-heading"><div><div className="eyebrow">MAPA BINÁRIO</div><h2>Segmentos principais</h2></div><span>{report.image.segments.length}</span></div>
              <div className="segment-table" role="table" aria-label="Segmentos do boot image">
                <div className="segment-table__head" role="row"><span>Segmento</span><span>Offset</span><span>Tamanho</span><span>Formato</span></div>
                {report.image.segments.map((segment) => <div className="segment-table__row" role="row" key={segment.name}><strong>{segment.name}</strong><code>{offset(segment.offset)}</code><span>{formatBytes(segment.size)}</span><span>{segment.compression}</span></div>)}
              </div>
            </section>

            <section className="glass-card cmdline-card">
              <div className="card-heading"><div><div className="eyebrow">KERNEL E CMDLINE</div><h2>Metadados sanitizados</h2></div><LockKeyhole size={18} /></div>
              <span>Versão encontrada</span><code>{report.kernelVersion || 'Não visível — kernel possivelmente comprimido'}</code>
              <span>Command line</span><code>{report.image.cmdline || 'Vazia ou não declarada'}</code>
            </section>
          </div>
        )}
      </div>

      <aside className="bootlab-sidebar">
        <section className="glass-card target-profile-card">
          <div className="target-profile-card__top"><span><Cpu size={19} /></span><div className="eyebrow">PERFIL ATIVO</div></div>
          <h2>Galaxy S21 FE</h2><p>Configuração de referência Exynos</p>
          <dl><div><dt>Modelo</dt><dd>SM-G990E</dd></div><div><dt>Codinome</dt><dd>r9s</dd></div><div><dt>SoC</dt><dd>Exynos 2100</dd></div><div><dt>Kernel ref.</dt><dd>Linux 5.4</dd></div><div><dt>Boot ref.</dt><dd>v3 / v4</dd></div></dl>
          <small>Referência de comparação, não uma regra para aceitar ou instalar imagens.</small>
        </section>
        <section className="glass-card lab-limits-card">
          <div className="eyebrow">LIMITES DESTA SANDBOX</div>
          <h2>O que ela não faz</h2>
          <ul><li><X size={14} /> Não emula o processador Exynos</li><li><X size={14} /> Não descomprime o kernel</li><li><X size={14} /> Não confirma nem descarta CVEs</li><li><X size={14} /> Não instala ou grava a imagem</li></ul>
          <button className="text-link" type="button" onClick={() => onNotify('A análise dinâmica exigirá um backend isolado e ainda não está implementada.')}>Por que não é uma VM real? <ChevronRight size={14} /></button>
        </section>
        <div className="lab-local-note"><LockKeyhole size={16} /><span>O boot.img nunca sai do seu dispositivo. O relatório contém apenas metadados.</span></div>
      </aside>

      <input ref={inputRef} type="file" accept=".img,application/octet-stream" onChange={selectFile} hidden />
    </div>
  );
}

function FileBoxIcon() {
  return <HardDrive size={15} />;
}
