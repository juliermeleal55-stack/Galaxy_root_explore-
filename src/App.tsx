import {
  BookOpenCheck,
  FlaskConical,
  LayoutDashboard,
  LoaderCircle,
  Menu,
  Microchip,
  ScanLine,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Brand } from './components/Brand';
import { evaluateDevice } from './lib/compatibility';
import { EMPTY_DEVICE, getDeviceFamily, S21_FE_EXYNOS_BASE } from './lib/device';
import { BootLabPage } from './pages/BootLabPage';
import { DiagnosticPage } from './pages/DiagnosticPage';
import { MethodsPage } from './pages/MethodsPage';
import { OverviewPage } from './pages/OverviewPage';
import { SafetyPage } from './pages/SafetyPage';
import { isNativeAndroid, readNativeDeviceInfo } from './plugins/deviceInfo';
import type { DeviceInfo, DeviceSource, ViewId } from './types';

const NAV_ITEMS = [
  { id: 'overview' as const, label: 'Visão geral', icon: LayoutDashboard },
  { id: 'diagnostic' as const, label: 'Diagnóstico', icon: ScanLine },
  { id: 'bootlab' as const, label: 'Boot Lab', icon: Microchip },
  { id: 'methods' as const, label: 'Métodos', icon: FlaskConical },
  { id: 'safety' as const, label: 'Segurança', icon: ShieldCheck },
];

function viewFromHash(): ViewId {
  const candidate = window.location.hash.replace('#', '');
  return NAV_ITEMS.some((item) => item.id === candidate) ? (candidate as ViewId) : 'overview';
}

export default function App() {
  const [view, setView] = useState<ViewId>(viewFromHash);
  const [device, setDevice] = useState<DeviceInfo | null>(null);
  const [source, setSource] = useState<DeviceSource>('base-profile');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const evaluations = useMemo(() => evaluateDevice(device ?? EMPTY_DEVICE), [device]);

  useEffect(() => {
    const onHashChange = () => setView(viewFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(null), 4500);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const navigate = (next: ViewId) => {
    setView(next);
    setMenuOpen(false);
    if (window.location.hash !== `#${next}`) window.location.hash = next;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const applyDevice = (next: DeviceInfo, nextSource: DeviceSource) => {
    setDevice(next);
    setSource(nextSource);
  };

  const useBaseProfile = () => {
    applyDevice(S21_FE_EXYNOS_BASE, 'base-profile');
    navigate('diagnostic');
    setNotice('Perfil-base carregado. Complete os dados do seu firmware.');
  };

  const readDevice = async () => {
    if (!isNativeAndroid()) {
      navigate('diagnostic');
      setNotice('No navegador, use a coleta ADB ou o preenchimento manual.');
      return;
    }
    setBusy(true);
    try {
      const result = await readNativeDeviceInfo();
      applyDevice(result, 'android');
      navigate('diagnostic');
      setNotice('Dados lidos localmente. Revise o perfil antes de exportar.');
    } catch (error) {
      navigate('diagnostic');
      setNotice(error instanceof Error ? error.message : 'Não foi possível ler os dados do Android.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Pular para o conteúdo</a>
      <aside className={`sidebar ${menuOpen ? 'is-open' : ''}`}>
        <div className="sidebar__brand"><Brand /><button className="sidebar__close" type="button" onClick={() => setMenuOpen(false)} aria-label="Fechar menu"><X size={20} /></button></div>
        <div className="sidebar__phase"><span>FASE ATUAL</span><strong><i /> 02 · Boot Lab</strong></div>
        <nav className="sidebar__nav" aria-label="Navegação principal">
          <span className="sidebar__label">LABORATÓRIO</span>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button key={item.id} type="button" className={view === item.id ? 'is-active' : ''} onClick={() => navigate(item.id)} aria-current={view === item.id ? 'page' : undefined}>
                <Icon size={19} strokeWidth={1.8} />
                <span>{item.label}</span>
                {view === item.id && <i />}
              </button>
            );
          })}
        </nav>
        <div className="sidebar__spacer" />
        <div className="sidebar__target">
          <span>ALVO INICIAL</span>
          <strong>SM-G990E</strong>
          <small>r9s · Exynos 2100</small>
        </div>
        <div className="sidebar__footer">
          <BookOpenCheck size={16} />
          <p>Somente aparelhos próprios ou com autorização explícita.</p>
        </div>
        <div className="sidebar__version"><span>GRE / 0.2.0</span><span>Research build</span></div>
      </aside>
      {menuOpen && <button className="sidebar-backdrop" aria-label="Fechar menu" type="button" onClick={() => setMenuOpen(false)} />}

      <div className="app-main">
        <header className="topbar">
          <div className="topbar__mobile-brand">
            <button type="button" className="icon-button" onClick={() => setMenuOpen(true)} aria-label="Abrir menu"><Menu size={21} /></button>
            <Brand compact />
          </div>
          <div className="topbar__context">
            <span>{NAV_ITEMS.find((item) => item.id === view)?.label}</span>
            <i />
            <strong>{device ? getDeviceFamily(device) : 'Nenhum aparelho conectado'}</strong>
          </div>
          <div className="topbar__right">
            <span className="local-indicator"><i /> Processamento local</span>
            <button className="button button--topbar" type="button" onClick={readDevice} disabled={busy}>
              {busy ? <LoaderCircle size={16} className="spin" /> : <ScanLine size={16} />}
              {busy ? 'Lendo…' : 'Ler aparelho'}
            </button>
          </div>
        </header>

        <main id="main-content">
          {view === 'overview' && (
            <OverviewPage device={device} source={source} evaluations={evaluations} onRead={readDevice} onUseBase={useBaseProfile} onNavigate={navigate} />
          )}
          {view === 'diagnostic' && (
            <DiagnosticPage device={device} source={source} busy={busy} onReadNative={readDevice} onApply={applyDevice} onUseBase={useBaseProfile} onNotify={setNotice} />
          )}
          {view === 'bootlab' && <BootLabPage onNotify={setNotice} />}
          {view === 'methods' && <MethodsPage device={device} evaluations={evaluations} onNavigate={navigate} />}
          {view === 'safety' && <SafetyPage />}
        </main>

        <footer className="app-footer">
          <span>Galaxy Root Explore · pesquisa aberta e autorizada</span>
          <span>Diagnóstico ≠ compatibilidade · Compatibilidade ≠ execução</span>
        </footer>
      </div>

      <nav className="mobile-nav" aria-label="Navegação móvel">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return <button key={item.id} type="button" className={view === item.id ? 'is-active' : ''} onClick={() => navigate(item.id)}><Icon size={20} /><span>{item.label === 'Visão geral' ? 'Início' : item.label === 'Diagnóstico' ? 'Aparelho' : item.label}</span></button>;
        })}
      </nav>

      {notice && <div className="toast" role="status"><span>{notice}</span><button type="button" onClick={() => setNotice(null)} aria-label="Dispensar aviso"><X size={16} /></button></div>}
    </div>
  );
}
