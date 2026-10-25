import {
  ArrowRight,
  Braces,
  CheckCircle2,
  ChevronRight,
  CircleDashed,
  FlaskConical,
  ScanLine,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { DeviceSummary } from '../components/DeviceSummary';
import { MethodCard } from '../components/MethodCard';
import { ROOT_METHODS } from '../data/methods';
import { isS21FeExynos } from '../lib/device';
import type { DeviceInfo, DeviceSource, MethodEvaluation, ViewId } from '../types';

interface OverviewPageProps {
  device: DeviceInfo | null;
  source: DeviceSource;
  evaluations: MethodEvaluation[];
  onRead: () => void;
  onUseBase: () => void;
  onNavigate: (view: ViewId) => void;
}

export function OverviewPage({ device, source, evaluations, onRead, onUseBase, onNavigate }: OverviewPageProps) {
  const targetIdentified = device ? isS21FeExynos(device) : false;

  return (
    <div className="page page--overview">
      <section className="hero">
        <div className="hero__orbit" aria-hidden="true"><i /><i /><i /></div>
        <div className="hero__content">
          <div className="eyebrow"><span className="pulse-dot" /> PROJETO 01 · S21 FE EXYNOS</div>
          <h1>Root começa<br />com <em>precisão.</em></h1>
          <p>
            Um laboratório para estudar acesso root autorizado no Galaxy,
            sem confundir variantes, firmwares ou níveis de confiança.
          </p>
          <div className="hero__actions">
            <button className="button button--primary" type="button" onClick={onRead}>
              <ScanLine size={18} /> Diagnosticar aparelho
            </button>
            <button className="button button--ghost" type="button" onClick={() => onNavigate('bootlab')}>
              Abrir Boot Lab <ArrowRight size={17} />
            </button>
          </div>
          <div className="hero__principles">
            <span><ShieldCheck size={14} /> Local por padrão</span>
            <span><Braces size={14} /> Perfil exato</span>
            <span><FlaskConical size={14} /> Pesquisa controlada</span>
          </div>
        </div>
        <aside className="target-card">
          <div className="target-card__index">ALVO / 01</div>
          <div className="target-card__device" aria-hidden="true">
            <div className="target-card__screen"><span>r9s</span><i /></div>
          </div>
          <div className="target-card__copy">
            <span>Samsung Galaxy</span>
            <h2>S21 FE 5G</h2>
            <p>SM-G990E <b>·</b> Exynos 2100</p>
          </div>
          <div className="target-card__status">
            <span className={targetIdentified ? 'is-identified' : ''}>
              {targetIdentified ? <CheckCircle2 size={15} /> : <CircleDashed size={15} />}
              {targetIdentified ? 'Alvo identificado' : 'Aguardando diagnóstico'}
            </span>
          </div>
        </aside>
      </section>

      <div className="overview-grid">
        {device ? (
          <DeviceSummary device={device} source={source} />
        ) : (
          <section className="empty-device">
            <div className="empty-device__visual" aria-hidden="true">
              <Smartphone size={34} strokeWidth={1.2} />
              <span><ScanLine size={18} /></span>
            </div>
            <div>
              <div className="eyebrow eyebrow--small">COMECE PELO APARELHO</div>
              <h2>Nenhum diagnóstico ainda</h2>
              <p>Leia este Android, importe uma coleta ADB ou comece com o perfil-base do SM-G990E.</p>
            </div>
            <div className="empty-device__actions">
              <button className="button button--secondary" type="button" onClick={onRead}>Coletar dados</button>
              <button className="text-link" type="button" onClick={onUseBase}>Usar perfil-base <ChevronRight size={15} /></button>
            </div>
          </section>
        )}

        <aside className="next-step-card">
          <div className="next-step-card__top">
            <span>PRÓXIMA AÇÃO</span>
            <span className="step-number">01</span>
          </div>
          <h3>{device ? 'Complete o perfil exato' : 'Identifique antes de testar'}</h3>
          <p>
            {device
              ? 'Firmware, fingerprint e kernel completo determinam o próximo passo da pesquisa.'
              : 'Modelo e chipset não bastam. Precisamos do firmware e do kernel que estão rodando agora.'}
          </p>
          <button className="text-link" type="button" onClick={() => onNavigate('diagnostic')}>
            Abrir diagnóstico <ArrowRight size={15} />
          </button>
          <div className="next-step-card__safe"><ShieldCheck size={15} /> Nenhuma alteração no sistema</div>
        </aside>
      </div>

      <section className="methods-preview">
        <div className="section-title-row">
          <div>
            <div className="eyebrow eyebrow--small">MATRIZ DE COMPATIBILIDADE</div>
            <h2>Três rotas, decisões diferentes</h2>
          </div>
          <button className="text-link" type="button" onClick={() => onNavigate('methods')}>
            Ver matriz completa <ArrowRight size={15} />
          </button>
        </div>
        <div className="method-grid method-grid--preview">
          {ROOT_METHODS.map((method) => (
            <MethodCard
              key={method.id}
              method={method}
              evaluation={device ? evaluations.find((item) => item.methodId === method.id) : undefined}
              compact
              onOpen={() => onNavigate('methods')}
            />
          ))}
        </div>
      </section>

      <section className="research-track">
        <div className="research-track__intro">
          <div className="eyebrow eyebrow--small">LINHA DE PESQUISA</div>
          <h2>Do diagnóstico ao teste controlado.</h2>
          <p>Cada etapa produz evidência. Nenhuma etapa é pulada por pressa.</p>
        </div>
        <ol className="research-track__steps">
          <li className="is-complete"><span>01</span><div><strong>Diagnóstico</strong><small>Disponível</small></div></li>
          <li className="is-current"><span>02</span><div><strong>Boot Lab</strong><small>Análise estática</small></div></li>
          <li><span>03</span><div><strong>Perfil r9s</strong><small>Firmware exato</small></div></li>
          <li><span>04</span><div><strong>Validação</strong><small>Aparelho autorizado</small></div></li>
        </ol>
      </section>
    </div>
  );
}
