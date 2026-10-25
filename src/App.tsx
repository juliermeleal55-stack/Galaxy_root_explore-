import { useEffect, useMemo, useState } from 'react';
import {
  Orbit,
  PackageOpen,
  Route,
  ShieldCheck,
  Smartphone,
  X,
  Zap,
} from 'lucide-react';
import type { DeviceInfo, DeviceSource, ViewId } from './types';
import { evaluateDevice } from './lib/compatibility';
import { EMPTY_DEVICE, S21_FE_EXYNOS_BASE } from './lib/device';
import { isNativeAndroid, readNativeDeviceInfo } from './plugins/deviceInfo';
import { RootPage } from './pages/RootPage';
import { BootLabPage } from './pages/BootLabPage';
import { DiagnosticPage } from './pages/DiagnosticPage';
import { MethodsPage } from './pages/MethodsPage';
import { SafetyPage } from './pages/SafetyPage';

const NAV_ITEMS: { id: ViewId; label: string; icon: typeof Zap }[] = [
  { id: 'diagnostic', label: 'Aparelho', icon: Smartphone },
  { id: 'bootlab', label: 'Payloads', icon: PackageOpen },
  { id: 'root', label: 'Root', icon: Zap },
  { id: 'methods', label: 'Rotas', icon: Route },
  { id: 'safety', label: 'Segurança', icon: ShieldCheck },
];

function viewFromHash(): ViewId {
  const candidate = window.location.hash.slice(1) as ViewId;
  return NAV_ITEMS.some((item) => item.id === candidate) ? candidate : 'root';
}

export default function App() {
  const [view, setView] = useState<ViewId>(viewFromHash);
  const [device, setDevice] = useState<DeviceInfo | null>(null);
  const [source, setSource] = useState<DeviceSource>('base-profile');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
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
    <div className={`app-shell app-shell--dock view-${view}`}>
      <a className="skip-link" href="#main-content">Pular para o conteúdo</a>
      <header className="root-topbar">
        <button className="root-brand" type="button" onClick={() => navigate('root')} aria-label="Galaxy Root Explore — início">
          <span className="root-brand__mark"><Orbit size={25} /></span>
          <span><strong>Galaxy Root Explore</strong><small>S21 FE / temporary root</small></span>
        </button>
        <div className="root-topbar__meta"><span className="live-dot" /> <span>R9S</span><b>v0.3.0</b></div>
      </header>

      <main id="main-content" className="app-main app-main--dock">
        {view === 'root' && <RootPage onOpenPayloads={() => navigate('bootlab')} />}
        {view === 'bootlab' && <BootLabPage onNotify={setNotice} />}
        {view === 'diagnostic' && (
          <DiagnosticPage device={device} source={source} busy={busy} onReadNative={readDevice} onApply={applyDevice} onUseBase={useBaseProfile} onNotify={setNotice} />
        )}
        {view === 'methods' && <MethodsPage device={device} evaluations={evaluations} onNavigate={navigate} />}
        {view === 'safety' && <SafetyPage />}
      </main>

      <nav className="root-dock" aria-label="Navegação principal">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              className={view === item.id ? 'is-active' : ''}
              onClick={() => navigate(item.id)}
              aria-current={view === item.id ? 'page' : undefined}
              aria-label={item.label}
            >
              <span className="root-dock__icon"><Icon size={21} strokeWidth={view === item.id ? 2.4 : 1.8} /></span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
      {notice && <div className="toast" role="status"><span>{notice}</span><button type="button" onClick={() => setNotice(null)} aria-label="Dispensar aviso"><X size={16} /></button></div>}
    </div>
  );
}
