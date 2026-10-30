import { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';
import { ExternalLink, Github, Loader2, ShieldCheck, TerminalSquare, Zap } from 'lucide-react';
import { ROOT_MANAGER_URL, RootEngine, type RootStatus } from '../plugins/rootEngine';

const PROJECTS = [
  { label: 'DFRoot', url: 'https://github.com/diabl0w/DFRoot' },
  { label: 'DFRoot S21', url: 'https://github.com/kurtulusakyuz/dfroot-s21' },
  { label: 'KernelSU Manager 32601', url: ROOT_MANAGER_URL },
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
  native_dfself_broker_trigger: 'disparo df_self + exec direto do serviço FIFO',
  native_hook_mutex: 'gate uid/tid aprovado; mutex criado',
  native_worker_exec: 'worker iniciou exec fora do libbase; UID ainda pendente',
  native_daemon_ready: 'FIFO externo pronto; id -u ainda pendente',
  native_window_aborted: 'aborto por perda de foreground',
  java_daemon_fifo: 'aguardando o FIFO root externo',
  java_flight_recorder: 'gravador de evidências do kernel iniciado',
  java_root_identity: 'executando id -u e validando saída exata 0',
  java_root_confirmed: 'uid=0 confirmado pelo canal fora do estágio',
  java_root_channel_ready: 'FIFO externo pronto; prova de uid=0 ainda pendente',
  java_root_service_external: 'serviço externo com uid=0; restauração liberada',
  java_dfself_dmesg: 'recuperando mensagens dfs: do kernel após cleanup',
  java_dfself_selinux: 'verificando SELinux permissivo após cleanup',
  java_dfself_swappiness: 'verificando swappiness 0 após cleanup',
  java_dfself_writeback: 'verificando o marcador dfWB após cleanup',
  java_root_environment: 'dfWB, SELinux 0 e swappiness 0 confirmados',
  java_cleanup_root_confirmed: 'uid=0 confirmado novamente após cleanup',
  java_native_restored: 'hook nativo restaurado; serviço root segue independente',
  java_kernelsu_confirmed: 'KernelSU 32601/UAPI 2/LKM confirmado',
  java_root_only: 'UID 0 confirmado; cleanup não confirmado',
  java_cleanup_only: 'UID 0 e cleanup confirmados; KernelSU não confirmado',
  java_complete: 'root temporário e KernelSU concluídos',
  native_cleanup: 'início da limpeza/restauração nativa',
  native_restore_trampoline: 'restaurando o trampoline original',
  native_restore_trampoline_verified: 'trampoline restaurado e verificado; hook desarmado',
  native_restore_quiesced: 'quiescência desarmada concluída',
  native_root_service_guard: 'exigindo prova uid=0 do serviço fora do estágio',
  native_root_service_external: 'serviço externo comprovado; estágio pode ser restaurado',
  native_restore_shellcode: 'restaurando o estágio libbase original',
  native_restore_shellcode_verified: 'estágio libbase restaurado e verificado',
  native_cache_drop: 'liberando cache temporário do crash_dump',
  native_cleanup_complete: 'restauração nativa concluída e verificada',
};


export function OneClickRootPage() {
  const isNative = Capacitor.isNativePlatform();
  const [status, setStatus] = useState<RootStatus | null>(null);
  const [starting, setStarting] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [restoredLog, setRestoredLog] = useState(false);
  const [kernelLog, setKernelLog] = useState<string[]>([]);
  const [previousBootLog, setPreviousBootLog] = useState<string[]>([]);
  const [bootReason, setBootReason] = useState<string[]>([]);
  const [highlights, setHighlights] = useState<string[]>([]);
  const [logHead, setLogHead] = useState<string[]>([]);
  const [census, setCensus] = useState('');
  const [bootReasonSummary, setBootReasonSummary] = useState('');
  const [recorderAge, setRecorderAge] = useState(-1);
  const [recorderRan, setRecorderRan] = useState(false);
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
        if (disposed) return;
        if (typeof saved.kernelLogAgeSeconds === 'number') setRecorderAge(saved.kernelLogAgeSeconds);
        setRecorderRan(Boolean(saved.kernelLogRecorded));
        setBootReasonSummary(saved.bootReasonSummary || '');
        setCensus(saved.kernelLogCensus || '');
        if (saved.kernelLogHighlights) {
          setHighlights(saved.kernelLogHighlights.split('\n').filter((line) => line.trim()).slice(0, 160));
        }
        if (saved.kernelLogHead) {
          setLogHead(saved.kernelLogHead.split('\n').filter((line) => line.trim()).slice(0, 40));
        }
        if (saved.bootReason) {
          setBootReason(saved.bootReason.split('\n').filter((line) => line.trim()).slice(-80));
        }
        if (saved.previousBootLog) {
          setPreviousBootLog(saved.previousBootLog.split('\n').filter((line) => line.trim()).slice(-400));
        }
        if (saved.kernelLog) {
          setKernelLog(saved.kernelLog.split('\n').filter((line) => line.trim()).slice(-400));
        }
        if (!saved.log) return;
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
        if (event.state === 'error') setError(event.message);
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
  const ksuActive = Boolean(status?.rooted && status?.kernelSuLoaded);
  const blocked = Boolean(status && !status.supported);
  const consumed = Boolean(status?.attemptConsumed && !active);
  const buttonLabel = active
    ? ksuActive ? 'ROOT + KERNELSU ATIVOS' : 'ROOT UID=0 · KERNELSU NÃO CONFIRMADO'
    : running
      ? 'APLICANDO ROOT + KERNELSU…'
      : !isNative
        ? 'USE O APK ANDROID'
        : !status
          ? error ? 'PLUGIN NATIVO INDISPONÍVEL' : 'VERIFICANDO APARELHO…'
          : consumed
            ? 'REINICIE PARA TENTAR NOVAMENTE'
            : blocked
              ? 'ROOT INDISPONÍVEL NESTE FIRMWARE'
              : 'OBTER ROOT TEMPORÁRIO';
  const lowBattery = typeof status?.batteryLevel === 'number'
    && status.batteryLevel >= 0 && status.batteryLevel < 50 && !status?.charging;
  const disabled = !isNative || active || running || blocked || consumed || !status;

  const deviceLines = [
    '* app version: 0.3.16-hzh4.12',
    `* model: ${status?.model || 'aguardando Android'}`,
    `* android version: ${status?.androidRelease || 'aguardando Android'}`,
    `* firmware: ${status?.firmware || 'aguardando Android'}`,
    `* kernel version: ${status?.kernelRelease || 'aguardando Android'}`,
    `* KernelSU Manager: ${status?.managerInstalled ? '32601 compatível' : '32601 necessário'}`,
    `* KernelSU ativo: ${ksuActive ? '32601/UAPI 2/LKM confirmado' : 'não confirmado'}`,
    `* último reboot declarado pelo bootloader: ${bootReasonSummary || 'não legível sem root'}`,
    `* bateria: ${typeof status?.batteryLevel === 'number' && status.batteryLevel >= 0 ? `${status.batteryLevel}%` : 'desconhecida'} · ${status?.charging ? 'carregando' : 'descarregando'}${status?.batterySource ? ` · via ${status.batterySource}` : ''}`,
    '* log: salvamento contínuo privado + kmsg do último boot (hzh4.10)',
    `* evidência kernel: ${recorderRan ? `gravada · ${kernelLog.length} linhas · ${recorderAge}s atrás` : 'sem gravação deste boot'}`,
    '* port: hzh4.11 · gate de bateria + fsync só do log + destaques · cadeia inalterada',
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

      <section className={`minimal-launch ${ksuActive ? 'is-active' : active ? 'is-root-only' : ''}`}>
        <div className="minimal-emblem">{active ? <ShieldCheck size={40} /> : <Zap size={40} />}</div>
        <button type="button" className="minimal-root-button" onClick={() => void launch()} disabled={disabled}>
          {running ? <Loader2 size={22} className="spin" /> : active ? <ShieldCheck size={22} /> : <Zap size={22} />}
          <span>{buttonLabel}</span>
        </button>
        <p className="minimal-consent">V12 experimental somente para SM-G990E/HZH4. A hzh4.11 mantém a cadeia reprovada da hzh4.7. Ela parte do log da hzh4.10, que agora chega até o último milissegundo e mostra que o kernel seguia normal e parou de escrever sem panic, sem AVC e sem watchdog — assinatura de reset que o kernel não imprime. Por isso a cadeia só inicia com carregador conectado ou bateria acima de 50%, o gravador deixa de fazer sync global e a interface passa a mostrar os destaques de todo o arquivo, não só o fim. Ao iniciar, você aceita riscos de panic, reboot e perda de dados. Sem flash de boot.</p>
      </section>

      <section className="minimal-console" aria-label="Informações e log do root" aria-live="polite">
        {deviceLines.map((line) => <div key={line}>{line}</div>)}
        <div>&nbsp;</div>
        {!isNative && <div>* modo web: o executor existe somente no APK Android.</div>}
        {status?.reasons.map((reason) => <div key={reason}>* bloqueio: {reason}</div>)}
        {consumed && <div>* tentativa deste boot já consumida; reinicie o aparelho.</div>}
        {lowBattery && (
          <div className="minimal-error">
            AVISO — bateria abaixo de 50% e sem carregador: se o aparelho reiniciar sem mensagem no
            kernel, repita com o carregador conectado. É a única variável que separa queda de tensão
            de reset do monitor seguro. A tentativa não é bloqueada.
          </div>
        )}
        {status?.interruptedPhase && (
          <div className="minimal-error">
            REBOOT NA ÚLTIMA TENTATIVA: {PHASE_LABELS[status.interruptedPhase] || 'fase não identificada'}
            {` [${status.interruptedPhase}]`}
          </div>
        )}
        {restoredLog && <div>* log da tentativa anterior restaurado do armazenamento privado.</div>}
        {active && (ksuActive
          ? <div>*** ROOT UID=0 + KERNELSU 32601/UAPI 2 CONFIRMADOS · ATÉ O REBOOT ***</div>
          : <div>*** SOMENTE ROOT UID=0 CONFIRMADO · KERNELSU NÃO CONFIRMADO ***</div>)}
        {error && <div className="minimal-error">ERRO: {error}</div>}
        {logs.map((line, index) => <div key={`${index}-${line.slice(0, 20)}`}>{line}</div>)}
        {!logs.length && !error && <div className="minimal-log-hint"><TerminalSquare size={16} /> O output nativo aparecerá aqui.</div>}
        <div ref={consoleEnd} />
      </section>

      {(kernelLog.length > 0 || previousBootLog.length > 0 || bootReason.length > 0 || highlights.length > 0) && (
        <details className="minimal-evidence">
          <summary>
            Evidência do kernel
            {recorderAge >= 0 && ` · gravada há ${recorderAge}s`}
            {kernelLog.length > 0 && ` · ${kernelLog.length} linhas hzh4.10`}
            {previousBootLog.length > 0 && ` · ${previousBootLog.length} linhas pstore`}
            {bootReason.length > 0 && ' · motivo do boot'}
            {census && ` · ${census}`}
          </summary>
          {highlights.length > 0 && (
            <>
              <p className="minimal-evidence-title">destaques no arquivo inteiro (dfs/avc/audit/segurança/watchdog)</p>
              <pre>{highlights.join('\n')}</pre>
            </>
          )}
          {highlights.length === 0 && census && (
            <p className="minimal-evidence-title">
              nenhuma linha de dfs:, avc, audit, panic, RKP/KDP/DEFEX/HDM ou watchdog no arquivo
            </p>
          )}
          {logHead.length > 0 && (
            <>
              <p className="minimal-evidence-title">início do arquivo (cabeçalho do gravador e snapshot)</p>
              <pre>{logHead.join('\n')}</pre>
            </>
          )}
          {bootReason.length > 0 && (
            <>
              <p className="minimal-evidence-title">motivo do último reboot (bootloader, lido sem root)</p>
              <pre>{bootReason.join('\n')}</pre>
            </>
          )}
          {previousBootLog.length > 0 && (
            <>
              <p className="minimal-evidence-title">pstore/last_kmsg do boot anterior (lido sem root)</p>
              <pre>{previousBootLog.join('\n')}</pre>
            </>
          )}
          {kernelLog.length > 0 && (
            <>
              <p className="minimal-evidence-title">kmsg do último boot (canal root hzh4.11)</p>
              <pre>{kernelLog.join('\n')}</pre>
            </>
          )}
          <p className="minimal-evidence-note">
            Se o aparelho reiniciou, a última linha antes do corte delimita a falha. A cadeia do exploit não é alterada por esta gravação.
          </p>
        </details>
      )}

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
