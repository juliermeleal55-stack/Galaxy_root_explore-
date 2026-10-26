import { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronRight,
  Circle,
  Clock3,
  Download,
  ExternalLink,
  Loader2,
  Minus,
  PackageOpen,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  TerminalSquare,
  X,
  Zap,
} from 'lucide-react';
import {
  ROOT_MANAGER_URL,
  RootEngine,
  type RootProgressEvent,
  type RootStage,
  type RootStatus,
} from '../plugins/rootEngine';

const STAGES: { id: Exclude<RootStage, 'failed'>; label: string; detail: string }[] = [
  { id: 'preflight', label: 'Preflight', detail: 'Firmware exato' },
  { id: 'exploit', label: 'DirtyFrag', detail: 'Page-cache chain' },
  { id: 'root', label: 'Root', detail: 'uid=0 confirmado' },
  { id: 'kernelsu', label: 'KernelSU', detail: 'Módulo e mounts' },
  { id: 'complete', label: 'Ativo', detail: 'Até o reboot' },
];

function CheckRow({ label, value, ok, pending }: { label: string; value: string; ok: boolean; pending?: boolean }) {
  return (
    <div className={`root-check ${!pending && !ok ? 'root-check--bad' : ''}`}>
      <span className="root-check__icon">{pending ? <Minus size={15} /> : ok ? <Check size={15} /> : <X size={15} />}</span>
      <div><strong>{label}</strong><small>{value}</small></div>
    </div>
  );
}

export function RootPage({ onOpenPayloads }: { onOpenPayloads: () => void }) {
  const isNative = Capacitor.isNativePlatform();
  const [status, setStatus] = useState<RootStatus | null>(null);
  const [loading, setLoading] = useState(isNative);
  const [starting, setStarting] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState('');
  const [logs, setLogs] = useState<string[]>([]);
  const [progress, setProgress] = useState<RootProgressEvent | null>(null);
  const [failed, setFailed] = useState(false);
  const consoleEnd = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    if (!isNative) return;
    try {
      const next = await RootEngine.getStatus();
      setStatus(next);
      setStarting(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setLoading(false);
    }
  }, [isNative]);

  useEffect(() => {
    if (!isNative) {
      setLoading(false);
      return;
    }
    let disposed = false;
    const handles: PluginListenerHandle[] = [];
    const listen = async () => {
      const logHandle = await RootEngine.addListener('rootLog', (event) => {
        const lines = event.message.split('\n').filter((line) => line.trim());
        if (lines.length) setLogs((current) => [...current, ...lines].slice(-600));
      });
      const progressHandle = await RootEngine.addListener('rootProgress', (event) => {
        if (event.stage === 'failed') {
          setFailed(true);
          setError(event.message);
        } else {
          setProgress(event);
          if (event.stage === 'complete') void refresh();
        }
      });
      const statusHandle = await RootEngine.addListener('rootStatus', (event) => {
        setStatus(event);
        setStarting(false);
      });
      if (disposed) {
        await Promise.all([logHandle.remove(), progressHandle.remove(), statusHandle.remove()]);
      } else {
        handles.push(logHandle, progressHandle, statusHandle);
      }
    };
    void listen();
    void refresh();
    const timer = window.setInterval(() => void refresh(), 4000);
    return () => {
      disposed = true;
      window.clearInterval(timer);
      handles.forEach((handle) => void handle.remove());
    };
  }, [isNative, refresh]);

  useEffect(() => {
    consoleEnd.current?.scrollIntoView({ block: 'nearest' });
  }, [logs]);

  const start = async () => {
    setError('');
    setFailed(false);
    setLogs([]);
    setProgress(null);
    setStarting(true);
    try {
      const result = await RootEngine.start({ acceptedRisk: accepted });
      if (result.alreadyActive) {
        setStatus(result);
        setStarting(false);
      }
    } catch (cause) {
      setStarting(false);
      setFailed(true);
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  };

  const exportLogs = () => {
    const body = [
      'Galaxy Root Explore 0.3.10 — S21 FE HZH4',
      `Data: ${new Date().toISOString()}`,
      `Firmware: ${status?.firmware ?? 'unknown'}`,
      `Kernel: ${status?.kernelRelease ?? 'unknown'}`,
      '',
      ...logs,
    ].join('\n');
    const url = URL.createObjectURL(new Blob([body], { type: 'text/plain;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `s21fe-root-${Date.now()}.log`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const busy = starting || Boolean(status?.running);
  const active = Boolean(status?.rooted && status?.kernelSuLoaded);
  const attemptBlocked = Boolean(status?.attemptConsumed && !active);
  const currentStage = active ? 'complete' : progress?.stage ?? 'preflight';
  const currentIndex = Math.max(0, STAGES.findIndex((stage) => stage.id === currentStage));
  const pending = !status;

  return (
    <div className="page root-page">
      <section className={`root-hero ${active ? 'root-hero--active' : ''}`}>
        <div className="root-hero__glow" />
        <div className="root-hero__heading">
          <div>
            <div className="eyebrow"><Zap size={14} /> DIRTYFRAG / R9S</div>
            <h1>Root temporário.<br /><em>Sem flash de boot.</em></h1>
            <p>Uma cadeia específica para o S21 FE Exynos, com preflight nativo e KernelSU até a próxima reinicialização.</p>
          </div>
          <button className="icon-button root-refresh" type="button" onClick={() => void refresh()} disabled={!isNative || busy} aria-label="Atualizar estado">
            <RefreshCw size={18} className={loading || busy ? 'spin' : ''} />
          </button>
        </div>

        <div className={`root-core ${busy ? 'is-running' : ''} ${active ? 'is-active' : ''}`}>
          <span className="root-core__ring root-core__ring--one" />
          <span className="root-core__ring root-core__ring--two" />
          <div className="root-core__center">
            {active ? <ShieldCheck size={38} /> : busy ? <Loader2 size={38} className="spin" /> : isNative ? <Zap size={38} /> : <Smartphone size={38} />}
            <strong>{active ? 'ROOT ATIVO' : busy ? 'INJETANDO' : !isNative ? 'MODO WEB' : attemptBlocked ? 'REINICIAR' : status?.supported ? 'PRONTO' : 'PREFLIGHT'}</strong>
            <small>{active ? 'até o reboot' : busy ? 'mantenha o app aberto' : !isNative ? 'use o APK Android' : attemptBlocked ? 'limpar estado do boot' : status?.supported ? 'GYI3 detectado' : 'verifique os requisitos'}</small>
          </div>
        </div>

        {active ? (
          <div className="root-active-banner">
            <CheckCircle2 size={23} />
            <div><strong>Root temporário + KernelSU ativos</strong><span>Não execute a cadeia novamente neste boot.</span></div>
          </div>
        ) : (
          <div className="root-action-area">
            <label className={`root-consent ${accepted ? 'is-checked' : ''}`}>
              <input type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} disabled={busy || !isNative} />
              <span className="root-consent__box">{accepted && <Check size={14} />}</span>
              <span>Entendo os riscos de panic/reboot, encerramento de apps e SELinux permissivo. Tenho backup e autorização para testar este aparelho.</span>
            </label>
            <button className="root-action" type="button" onClick={() => void start()} disabled={!isNative || busy || !status?.supported || !accepted || attemptBlocked}>
              {busy ? <Loader2 size={22} className="spin" /> : <Zap size={22} />}
              <span>{busy ? 'Executando cadeia…' : attemptBlocked ? 'Reinicie para uma nova tentativa' : isNative ? 'Obter root temporário' : 'Disponível no APK Android'}</span>
              {!busy && isNative && <ChevronRight size={20} />}
            </button>
          </div>
        )}
        {error && <div className="root-error" role="alert"><ShieldAlert size={18} /><span>{error}</span></div>}
      </section>

      <div className="root-info-grid">
        <section className="root-panel">
          <div className="root-panel__title"><div><span className="eyebrow">EXACT TARGET</span><h2>Preflight do aparelho</h2></div><Smartphone size={20} /></div>
          <CheckRow label="Modelo / variante" value={status ? `${status.model} / ${status.codename}` : 'Aguardando Android'} ok={status?.model === 'SM-G990E' && status.codename === 'r9s'} pending={pending} />
          <CheckRow label="Firmware GYI3" value={status?.firmware || 'G990EXXSIGYI3 necessário'} ok={Boolean(status && status.firmware === status.targetFirmware)} pending={pending} />
          <CheckRow label="Kernel 30976065" value={status?.kernelRelease || '5.4.242-30976065 necessário'} ok={Boolean(status && status.kernelRelease === status.targetKernel)} pending={pending} />
          <CheckRow label="Android 15 / arm64" value={status ? `Android ${status.androidRelease} · ${status.abi}` : 'API 35 · arm64-v8a'} ok={status?.androidRelease === '15' && status.abi === 'arm64-v8a'} pending={pending} />
          {status && status.reasons.length > 0 && <p className="root-panel__note">HZH4/Android 16 e outros kernels não possuem executor nesta versão.</p>}
        </section>

        <section className="root-panel root-manager">
          <div className="root-panel__title"><div><span className="eyebrow">ROOT MANAGER</span><h2>KernelSU compatível</h2></div><ShieldCheck size={20} /></div>
          <div className="root-manager__status">
            <span className={`root-manager__dot ${status?.managerInstalled ? 'is-ok' : ''}`} />
            <div>
              <strong>{status?.managerInstalled ? 'Manager 32601 detectado' : status?.managerDetected ? 'Versão incompatível' : 'Manager necessário'}</strong>
              <p>Use o build do port S21 para gerenciar permissões depois da injeção.</p>
            </div>
          </div>
          <a className="root-manager__link" href={ROOT_MANAGER_URL} target="_blank" rel="noreferrer">
            Abrir release do gerenciador <ExternalLink size={15} />
          </a>
          <button className="root-payload-link" type="button" onClick={onOpenPayloads}>
            <PackageOpen size={18} /><span><strong>Validar firmware no Payload Lab</strong><small>boot.img, hash, cmdline e superfície ADB</small></span><ChevronRight size={17} />
          </button>
        </section>
      </div>

      <section className="root-panel root-progress-panel">
        <div className="root-panel__title"><div><span className="eyebrow">LIVE CHAIN</span><h2>Progresso da injeção</h2></div><Clock3 size={20} /></div>
        <div className="root-timeline">
          {STAGES.map((stage, index) => {
            const done = active || index < currentIndex;
            const current = !active && index === currentIndex;
            return (
              <div className={`root-stage ${done ? 'is-done' : ''} ${current ? 'is-current' : ''} ${current && failed ? 'is-failed' : ''}`} key={stage.id}>
                <span className="root-stage__marker">{done ? <Check size={14} /> : current && busy ? <Loader2 size={14} className="spin" /> : current && failed ? <X size={14} /> : <Circle size={11} />}</span>
                <div><strong>{stage.label}</strong><small>{stage.detail}</small></div>
              </div>
            );
          })}
        </div>
        {progress && !active && <p className="root-progress-message">{progress.message}</p>}
      </section>

      <section className="root-panel root-console-panel">
        <div className="root-panel__title">
          <div><span className="eyebrow">NATIVE OUTPUT</span><h2>Log da cadeia</h2></div>
          <button className="icon-button" type="button" onClick={exportLogs} disabled={!logs.length} aria-label="Exportar log"><Download size={17} /></button>
        </div>
        <div className="root-console" aria-live="polite">
          {logs.length ? logs.map((line, index) => <div key={`${index}-${line.slice(0, 16)}`}><span>{String(index + 1).padStart(3, '0')}</span>{line}</div>) : (
            <div className="root-console__empty"><TerminalSquare size={23} /><p>O output nativo aparecerá aqui. Nenhum sucesso é presumido.</p></div>
          )}
          <div ref={consoleEnd} />
        </div>
      </section>

      <section className="root-recovery">
        <RotateCcw size={22} />
        <div><strong>Recuperação: reinicie o aparelho</strong><p>O módulo sai da memória no reboot. Sem flash de boot/system; arquivos de suporte do KernelSU em <code>/data/adb</code> podem permanecer e devem ser removidos pelo gerenciador quando necessário.</p></div>
      </section>
      <div className="root-risk-note"><AlertTriangle size={16} /> Executor experimental baseado em relato comunitário para GYI3. Ainda não validado pelo projeto em hardware físico.</div>
    </div>
  );
}
