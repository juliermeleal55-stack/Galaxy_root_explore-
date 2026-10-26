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
  java_preflight: 'preflight',
  native_patch_crash_dump: 'patch do crash_dump',
  native_df_self_probe: 'leitura do alvo vendor',
  native_patch_vendor_df_self: 'gravação do df_self no vendor',
  native_df_self_verified: 'verificação do df_self',
  native_sud_launcher: 'caminho do sud validado (V9/V10)',
  native_dfself_loader: 'loader Samsung + df_self; preparando libc++',
  native_patch_libcxx: 'patch do libc++',
  native_stray_check: 'verificação de blocos divergentes',
  native_settle_hook: 'estabilização do hook / disparo antecipado (V5)',
  native_libcxx_prepared: 'shellcode preparado; hook desarmado',
  native_settle_pages: 'estabilização da page-cache; hook desarmado',
  native_arm_hook: 'ativação do trampolim libc++',
  native_hook_armed: 'hook ativo; preparando disparo',
  native_fullclone_exec_trigger: 'disparo full clone + exec do sud (V10)',
  native_dfself_broker_trigger: 'disparo df_self + serviço root inline',
  native_payload_entered: 'payload alcançado antes do gate uid/tid',
  native_clone_failed: 'clone completo falhou após as tentativas',
  native_sud_exec_trigger: 'disparo vfork + exec do sud (V9)',
  native_sud_exec: 'filho chegou ao execve do sud',
  native_sud_exec_failed: 'execve do sud falhou; consultar dfws',
  native_sud_started: 'processo sud iniciado; socket e id pendentes',
  native_window_aborted: 'aborto nativo por perda de foreground',
  native_partial_trigger: 'disparo do daemon parcial (V8)',
  native_df_self_insmod: 'primeiro insmod / df_self (V6/V7)',
  native_hook_mutex: 'hook executado; mutex /dev/df criado',
  native_hook_fired: 'hook confirmado por /dev/dfH',
  native_grandclone_failed: 'clone do grandchild df_self falhou',
  native_df_self_grandchild: 'grandchild df_self alcançado',
  native_df_self_exec: 'execve do insmod Samsung alcançado',
  native_df_self_exec_failed: 'execve do insmod Samsung falhou',
  native_df_self_writeback: 'df_self avançou até o writeback',
  native_df_self_failed: 'insmod do df_self falhou',
  native_df_self_loaded: 'df_self carregado; aguardando serviço inline',
  native_socket_failed: 'criação do socket root falhou',
  native_bind_failed: 'bind do socket root falhou',
  native_listen_failed: 'listen do socket root falhou',
  native_daemon_ready: 'serviço root inline escutando; id pendente',
  java_root_probe: 'probe do daemon root',
  java_daemon_socket: 'aguardando o socket do sud',
  java_root_identity: 'id real; dfROOTED somente com uid=0',
  java_partial_root: 'uid=0 confirmado por id; root parcial',
  java_shizuku_start: 'tentativa de iniciar o Shizuku',
  java_partial_complete: 'root parcial concluído; sem KernelSU',
  java_kernelsu_deploy: 'implantação dos arquivos do KernelSU (rota anterior)',
  java_kernelsu_copy: 'cópia do módulo KernelSU',
  java_kernelsu_insmod: 'insmod do KernelSU',
  java_kernelsu_loaded: 'KernelSU carregado',
  java_kernelsu_permissions: 'permissões do KernelSU',
  java_kernelsu_mounts: 'montagens dos módulos',
  java_kernelsu_services: 'serviços dos módulos',
  java_native_cleanup: 'limpeza/restauração nativa',
  native_cleanup: 'limpeza/restauração nativa',
  java_complete: 'conclusão',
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
  const active = Boolean(status?.rooted && status?.kernelSuLoaded);
  const partial = Boolean(status?.partialRoot || (status?.rooted && !status?.kernelSuLoaded));
  const anyRoot = active || partial;
  const blocked = Boolean(status && !status.supported);
  const consumed = Boolean(status?.attemptConsumed && !anyRoot);
  const buttonLabel = active
    ? 'ROOT TEMPORÁRIO ATIVO'
    : running
      ? 'APLICANDO ROOT PARCIAL…'
      : partial
        ? 'ROOT PARCIAL ATIVO'
        : !isNative
          ? 'USE O APK ANDROID'
          : !status
            ? error ? 'PLUGIN NATIVO INDISPONÍVEL' : 'VERIFICANDO APARELHO…'
            : consumed
              ? 'REINICIE PARA TENTAR NOVAMENTE'
              : blocked
                ? 'ROOT INDISPONÍVEL NESTE FIRMWARE'
                : 'OBTER ROOT PARCIAL';
  const disabled = !isNative || anyRoot || running || blocked || consumed || !status;

  const deviceLines = [
    '* app version: 0.3.11',
    `* model: ${status?.model || 'aguardando Android'}`,
    `* android version: ${status?.androidRelease || 'aguardando Android'}`,
    `* firmware: ${status?.firmware || 'aguardando Android'}`,
    `* kernel version: ${status?.kernelRelease || 'aguardando Android'}`,
    '* log: salvamento contínuo privado + restauração após reboot',
    '* port: HZH4 V11 df_self + serviço inline · somente root',
  ];

  return (
    <main className="minimal-shell">
      <header className="minimal-header">
        <div>
          <h1>Galaxy Root</h1>
          <p>S21 FE · root parcial temporário autorizado</p>
        </div>
        <a href="https://github.com/juliermeleal55-stack/Galaxy_root_explore-" target="_blank" rel="noreferrer" aria-label="Abrir este projeto no GitHub">
          <Github size={27} />
        </a>
      </header>

      <section className={`minimal-launch ${anyRoot ? 'is-active' : ''}`}>
        <div className="minimal-emblem">{anyRoot ? <ShieldCheck size={40} /> : <Zap size={40} />}</div>
        <button type="button" className="minimal-root-button" onClick={() => void launch()} disabled={disabled}>
          {running ? <Loader2 size={22} className="spin" /> : anyRoot ? <ShieldCheck size={22} /> : <Zap size={22} />}
          <span>{buttonLabel}</span>
        </button>
        <p className="minimal-consent">A V11 tenta root parcial com o loader Samsung, df_self e serviço inline, sem executar sud e sem Shizuku ou KernelSU. Ao iniciar, você aceita os riscos de panic, reboot e perda de dados. Sem flash de boot.</p>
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
        {active && <div>*** ROOT + KERNELSU ATIVOS ATÉ O REBOOT ***</div>}
        {partial && !active && <div>*** ROOT PARCIAL UID=0 ATIVO · SEM KERNELSU · ATÉ O REBOOT ***</div>}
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
