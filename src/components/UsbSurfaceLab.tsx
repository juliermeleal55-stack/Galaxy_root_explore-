import {
  Cable,
  Check,
  Clipboard,
  FileJson,
  LockKeyhole,
  Search,
  ShieldCheck,
  TerminalSquare,
  Upload,
  UserRound,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { parseUsbSurface } from '../lib/boot/usbSurface';
import type { UsbSurfaceReport } from '../lib/boot/types';

const COLLECTOR_COMMAND = 'python3 scripts/collect_usb_surface.py --output usb-surface.json';

export function UsbSurfaceLab({ onNotify }: { onNotify: (message: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [report, setReport] = useState<UsbSurfaceReport | null>(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    if (!report) return [];
    const term = query.trim().toLowerCase();
    return report.services.filter((service) => !term || `${service.name} ${service.interfaceName}`.toLowerCase().includes(term));
  }, [report, query]);

  const importReport = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const selected = input.files?.[0];
    if (!selected) return;
    try {
      if (selected.size > 2 * 1024 * 1024) throw new Error('O relatório excede o limite de 2 MiB.');
      setReport(parseUsbSurface(await selected.text()));
      setError('');
      setQuery('');
      onNotify('Superfície ADB importada. Nenhum serviço foi chamado.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível importar o relatório.');
    } finally {
      input.value = '';
    }
  };

  const copyCommand = async () => {
    try {
      await navigator.clipboard.writeText(COLLECTOR_COMMAND);
      onNotify('Comando do inventário ADB copiado.');
    } catch {
      onNotify(COLLECTOR_COMMAND);
    }
  };

  return (
    <div className="usb-lab">
      {!report ? (
        <div className="usb-intro">
          <section className="glass-card usb-collector-card">
            <span className="usb-collector-card__icon"><TerminalSquare size={27} /></span>
            <div className="eyebrow">COLETOR AUTORIZADO · SOMENTE LEITURA</div>
            <h2>Mapeie serviços sem atravessar fronteiras.</h2>
            <p>Execute o coletor no computador com um SM-G990E conectado e a depuração USB autorizada. Depois importe o JSON para pesquisar a superfície registrada.</p>
            <div className="usb-command"><code>{COLLECTOR_COMMAND}</code><button type="button" onClick={copyCommand} aria-label="Copiar comando"><Clipboard size={17} /></button></div>
            <div className="usb-collector-actions">
              <button className="button button--primary" type="button" onClick={() => inputRef.current?.click()}><Upload size={17} /> Importar usb-surface.json</button>
              <button className="button button--ghost" type="button" onClick={copyCommand}><Clipboard size={16} /> Copiar coletor</button>
            </div>
            {error && <div className="lab-error" role="alert"><X size={18} /><div><strong>Importação recusada</strong><p>{error}</p></div></div>}
          </section>

          <aside className="usb-policy">
            <section className="glass-card">
              <div className="eyebrow">POLÍTICA DE COLETA</div><h2>Visibilidade sem escalada</h2>
              <div className="policy-list policy-list--allowed"><span><Check size={14} /> id e getenforce</span><span><Check size={14} /> service list</span><span><Check size={14} /> getprop em allowlist</span><span><Check size={14} /> uname e /proc/version</span></div>
              <div className="policy-list policy-list--blocked"><span><X size={14} /> adb root ou su</span><span><X size={14} /> setprop ou pm grant</span><span><X size={14} /> Invocar serviços encontrados</span></div>
            </section>
            <div className="lab-local-note"><ShieldCheck size={16} /><span>Ser listado não significa ser oculto, acessível ou vulnerável.</span></div>
          </aside>
        </div>
      ) : (
        <div className="usb-result">
          <section className="usb-summary glass-card">
            <div className="usb-summary__heading"><span><Cable size={23} /></span><div><div className="eyebrow">SUPERFÍCIE IMPORTADA</div><h2>{report.device.model || 'Galaxy'} <code>{report.device.codename}</code></h2><p>{report.device.firmware || 'Firmware não informado'}</p></div><button className="button button--ghost" type="button" onClick={() => setReport(null)}>Nova coleta</button></div>
            <div className="usb-environment">
              <div><span><UserRound size={15} /> Identidade</span><strong>{report.environment.identity.match(/uid=\d+\(([^)]+)\)/)?.[1] || 'Não informada'}</strong><small>{report.environment.identity || 'Sem saída de id'}</small></div>
              <div><span><ShieldCheck size={15} /> SELinux</span><strong>{report.environment.selinux || 'Desconhecido'}</strong><small>Estado no momento da coleta</small></div>
              <div><span><LockKeyhole size={15} /> Debuggable</span><strong>{report.environment.debuggable || 'Não exposto'}</strong><small>ro.secure={report.environment.secure || '?'}</small></div>
              <div><span><FileJson size={15} /> Serviços</span><strong>{report.services.length}</strong><small>Registrados no ServiceManager</small></div>
            </div>
          </section>

          <section className="glass-card services-card">
            <div className="services-card__top"><div><div className="eyebrow">INVENTÁRIO</div><h2>Serviços registrados</h2><p>Pesquise por nome ou interface. A lista é um ponto de partida para revisão, não um scanner de vulnerabilidades.</p></div><label className="service-search"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar serviço ou interface…" aria-label="Buscar serviços" />{query && <button type="button" onClick={() => setQuery('')} aria-label="Limpar busca"><X size={15} /></button>}</label></div>
            <div className="service-list">
              <div className="service-list__head"><span>#</span><span>Serviço</span><span>Interface declarada</span><span /></div>
              {filtered.slice(0, 200).map((service, index) => <div className="service-row" key={`${service.name}-${service.interfaceName}`}><span>{String(index + 1).padStart(2, '0')}</span><code>{service.name}</code><span>{service.interfaceName || 'Não declarada'}</span><span>listado</span></div>)}
              {!filtered.length && <div className="service-empty"><Search size={22} /><p>Nenhum serviço corresponde a “{query}”.</p></div>}
            </div>
            {filtered.length > 200 && <div className="service-limit">Mostrando 200 de {filtered.length} resultados. Refine a busca para reduzir a lista.</div>}
            <div className="services-card__footer"><span><LockKeyhole size={14} /> Coleta local, sem invocação de métodos</span><span>{report.createdAt}</span></div>
          </section>
        </div>
      )}
      <input ref={inputRef} type="file" accept="application/json,.json" onChange={importReport} hidden />
    </div>
  );
}
