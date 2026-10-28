import { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';
import { ExternalLink, Github, Loader2, ShieldCheck, TerminalSquare, Zap } from 'lucide-react';
import { RootEngine, type RootStatus } from '../plugins/rootEngine';

const PROJECTS = [
  { label: 'DFRoot', url: 'https://github.com/diabl0w/DFRoot' },
  { label: 'DFRoot S21', url: 'https://github.com/kurtulusakyuz/dfroot-s21' },
  { label: 'Root My Galaxy', url: 'https://github.com/BuSung-dev/Root-My-Galaxy' },
];

const PHASE_LABELS: Record<string, string> = {
  java_preflight: 'preflight Java',
  native_hzh4_preflight: 'gates nativos HZH4',
  native_hook_staging_preflight: 'validação read-only do staging libbase',
  native_patch_crash_dump: 'patch do crash_dump',
  native_df_self_probe: 'leitura do alvo vendor',
  native_patch_vendor_df_self: 'gravação do df_self no vendor',
  native_df_self_verified: 'verificação do df_self',
  native_dfself_loader: 'loader Samsung + df_self',
  native_patch_libbase_hzh4: 'preparação do estágio libbase',
  native_libbase_hzh4_prepared: 'estágio preparado; trampoline desarmado',
  native_stray_check: 'verificação de blocos divergentes',
  native_settle_pages: 'estabilização da page-cache; hook desarmado',
  native_arm_hook: 'ativação do trampoline StringPrintf',
  native_hook_armed: 'hook ativo; preparando disparo',
  native_dfself_broker_trigger: 'disparo df_self + serviço root inline',
  native_hook_mutex: 'gate uid/tid aprovado; mutex criado',
  native_daemon_ready: 'daemon escutando; id -u ainda pendente',
  native_window_aborted: 'aborto por perda de foreground',
  java_daemon_socket: 'aguardando o socket root inline',
  java_root_identity: 'executando id -u e validando saída exata 0',
  java_root_confirmed: 'uid=0 confirmado; sem KernelSU',
  java_complete: 'root temporário concluído',
  native_cleanup: 'limpeza/restauração nativa',
};


export function OneClickRootPage() {
  const isNative = Capacitor.isNativePlatform();
  const [status, setStatus] = useState<RootStatus | null>(null);
  const [starting, setStarting] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [restoredLog, setRestoredLog] = useState(false);
  const [error, setError] = useState('');
  const consoleEnd = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    if (!isNative) return;
    try {
      const next = await RootEngine.getStatus();
      setStatus(next);
      setStarting(false);
    } catch (cause) {
      setStarting(false);
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  }, [isNative]);

  useEffect(() => {
    if (!isNative) return;
    let disposed = false;
    const restore = async () => {
      try {
        const saved = await RootEngine.getSavedLog();
        if (disposed || !saved.log) return;
        const lines = saved.log.split('\n').filter((line) => line.trim());
        setLogs(lines.slice(-1200));
        setRestoredLog(true);
      } catch {
        // A unreadable diagnostic file must not disable the root preflight.
      }
    };
    void restore();
    return () => { disposed = true; };
  }, [isNative]);

  useEffect(() => {
    if (!isNative) return;
    let disposed = false;
    const handles: PluginListenerHandle[] = [];
    const listen = async () => {
      const logHandle = await RootEngine.addListener('rootLog', (event) => {
        const lines = event.message.split('\n').filter((line) => line.trim());
        if (lines.length) setLogs((current) => [...current, ...lines].slice(-600));
      });
      const progressHandle = await RootEngine.addListener('rootProgress', (event) => {
        if (event.stage === 'failed') setError(event.message);
        if (event.stage === 'complete') void refresh();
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
  }, [logs, error]);

  const launch = async () => {
    setError('');
    if (!isNative || !status?.supported || status.attemptConsumed) return;
    setLogs([]);
    setRestoredLog(false);
    setStarting(true);
    try {
      const result = await RootEngine.start({ acceptedRisk: true });
      if (result.alreadyActive) {
        setStatus(result);
        setStarting(false);
      }
    } catch (cause) {
      setStarting(false);
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  };

  const running = starting || Boolean(status?.running);
  const active = Boolean(status?.rooted);
  const blocked = Boolean(status && !status.supported);
  const consumed = Boolean(status?.attemptConsumed && !active);
  const buttonLabel = active
    ? 'ROOT TEMPORÁRIO UID=0 ATIVO'
    : running
      ? 'APLICANDO ROOT…'
      : !isNative
        ? 'USE O APK ANDROID'
        : !status
          ? error ? 'PLUGIN NATIVO INDISPONÍVEL' : 'VERIFICANDO APARELHO…'
          : consumed
            ? 'REINICIE PARA TENTAR NOVAMENTE'
            : blocked
              ? 'ROOT INDISPONÍVEL NESTE FIRMWARE'
              : 'OBTER ROOT TEMPORÁRIO';
  const disabled = !isNative || active || running || blocked || consumed || !status;

  const deviceLines = [
    '* app version: 0.3.12-hzh4.1',
    `* model: ${status?.model || 'aguardando Android'}`,
    `* android version: ${status?.androidRelease || 'aguardando Android'}`,
    `* firmware: ${status?.firmware || 'aguardando Android'}`,
    `* kernel version: ${status?.kernelRelease || 'aguardando Android'}`,
    '* log: salvamento contínuo privado + restauração após reboot',
    '* port: HZH4 V12 · libbase/StringPrintf · validação física pendente',
  ];

  return (
    <main className="minimal-shell">
      <header className="minimal-header">
        <div>
          <h1>Galaxy Root</h1>
          <p>S21 FE HZH4 · root temporário experimental</p>
        </div>
        <a href="https://github.com/juliermeleal55-stack/Galaxy_root_explore-" target="_blank" rel="noreferrer" aria-label="Abrir este projeto no GitHub">
          <Github size={27} />
        </a>
      </header>

      <section className={`minimal-launch ${active ? 'is-active' : ''}`}>
        <div className="minimal-emblem">{active ? <ShieldCheck size={40} /> : <Zap size={40} />}</div>
        <button type="button" className="minimal-root-button" onClick={() => void launch()} disabled={disabled}>
          {running ? <Loader2 size={22} className="spin" /> : active ? <ShieldCheck size={22} /> : <Zap size={22} />}
          <span>{buttonLabel}</span>
        </button>
        <p className="minimal-consent">V12 experimental somente para SM-G990E/HZH4: DirtyFrag, df_self, hook libbase/StringPrintf e serviço inline. Não carrega KernelSU nem Shizuku. Ao iniciar, você aceita riscos de panic, reboot e perda de dados. Sem flash de boot.</p>
      </section>

      <section className="minimal-console" aria-label="Informações e log do root" aria-live="polite">
        {deviceLines.map((line) => <div key={line}>{line}</div>)}
        <div>&nbsp;</div>
        {!isNative && <div>* modo web: o executor existe somente no APK Android.</div>}
        {status?.reasons.map((reason) => <div key={reason}>* bloqueio: {reason}</div>)}
        {consumed && <div>* tentativa deste boot já consumida; reinicie o aparelho.</div>}
        {status?.interruptedPhase && (
          <div className="minimal-error">
            REBOOT NA ÚLTIMA TENTATIVA: {PHASE_LABELS[status.interruptedPhase] || 'fase não identificada'}
            {` [${status.interruptedPhase}]`}
          </div>
        )}
        {restoredLog && <div>* log da tentativa anterior restaurado do armazenamento privado.</div>}
        {active && <div>*** ROOT TEMPORÁRIO UID=0 CONFIRMADO · SEM KERNELSU · ATÉ O REBOOT ***</div>}
        {error && <div className="minimal-error">ERRO: {error}</div>}
        {logs.map((line, index) => <div key={`${index}-${line.slice(0, 20)}`}>{line}</div>)}
        {!logs.length && !error && <div className="minimal-log-hint"><TerminalSquare size={16} /> O output nativo aparecerá aqui.</div>}
        <div ref={consoleEnd} />
      </section>

      <footer className="minimal-projects">
        <span>Páginas dos projetos</span>
        <div>
          {PROJECTS.map((project) => (
            <a key={project.label} href={project.url} target="_blank" rel="noreferrer">
              {project.label}<ExternalLink size={13} />
            </a>
          ))}
        </div>
      </footer>

      <div className="minimal-watermark">By:Julier</div>
    </main>
  );
}
