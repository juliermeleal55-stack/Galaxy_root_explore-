import { BookOpen, CalendarDays, CircleAlert, ScanLine } from 'lucide-react';
import { MethodCard } from '../components/MethodCard';
import { SectionHeader } from '../components/SectionHeader';
import { CATALOG_SNAPSHOT_DATE, ROOT_METHODS } from '../data/methods';
import type { DeviceInfo, MethodEvaluation, ViewId } from '../types';

export function MethodsPage({ device, evaluations, onNavigate }: {
  device: DeviceInfo | null;
  evaluations: MethodEvaluation[];
  onNavigate: (view: ViewId) => void;
}) {
  return (
    <div className="page page--methods">
      <SectionHeader
        eyebrow="MATRIZ DE MÉTODOS"
        title="Compatibilidade não é suposição."
        description="Cada rota tem requisitos e evidências próprios. A comparação usa o diagnóstico atual e um catálogo local datado."
        action={
          <button className="button button--secondary" type="button" onClick={() => onNavigate('diagnostic')}>
            <ScanLine size={17} /> {device ? 'Revisar diagnóstico' : 'Diagnosticar aparelho'}
          </button>
        }
      />

      <div className="catalog-notice">
        <CircleAlert size={20} />
        <div>
          <strong>Executor restrito ao alvo GYI3</strong>
          <p>DirtyFrag está integrado somente para o firmware/kernel documentado. Qualquer divergência mantém a execução bloqueada; não force payloads de terceiros.</p>
        </div>
        <span><CalendarDays size={14} /> Catálogo: {new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' }).format(new Date(`${CATALOG_SNAPSHOT_DATE}T00:00:00Z`))}</span>
      </div>

      {!device && (
        <button className="inline-empty" type="button" onClick={() => onNavigate('diagnostic')}>
          <ScanLine size={18} />
          <span><strong>Sem aparelho em análise</strong><small>Adicione um diagnóstico para personalizar os resultados.</small></span>
          <span>Começar</span>
        </button>
      )}

      <div className="method-grid method-grid--full">
        {ROOT_METHODS.map((method) => (
          <MethodCard
            key={method.id}
            method={method}
            evaluation={device ? evaluations.find((item) => item.methodId === method.id) : undefined}
          />
        ))}
      </div>

      <section className="matching-rules">
        <div className="matching-rules__icon"><BookOpen size={22} /></div>
        <div>
          <div className="eyebrow eyebrow--small">REGRA FAIL-CLOSED</div>
          <h2>O que um futuro estado “verificado” exige</h2>
          <p>Um alvo só pode avançar quando todos os elementos convergem. Na dúvida, o resultado permanece bloqueado.</p>
        </div>
        <ol>
          <li><span>01</span><div><strong>Identidade</strong><p>Modelo e codinome exatos; SM-G990B não cobre SM-G990E.</p></div></li>
          <li><span>02</span><div><strong>Software</strong><p>Firmware, fingerprint e kernel correspondentes ao alvo.</p></div></li>
          <li><span>03</span><div><strong>Evidência</strong><p>Revisão estática, artefatos verificáveis e teste documentado no hardware.</p></div></li>
          <li><span>04</span><div><strong>Recuperação</strong><p>Backup, firmware de restauração e procedimento de interrupção.</p></div></li>
        </ol>
      </section>
    </div>
  );
}
