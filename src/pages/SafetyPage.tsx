import {
  ArrowUpRight,
  BatteryCharging,
  Check,
  CheckCircle2,
  DatabaseBackup,
  FileWarning,
  HardDriveDownload,
  Scale,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { SectionHeader } from '../components/SectionHeader';

const CHECKLIST = [
  { id: 'ownership', label: 'O aparelho é meu ou tenho autorização explícita para testá-lo.', icon: UserCheck },
  { id: 'backup', label: 'Tenho backup dos dados e entendo que desbloqueio pode apagar tudo.', icon: DatabaseBackup },
  { id: 'firmware', label: 'Sei obter o firmware oficial exato para restauração.', icon: HardDriveDownload },
  { id: 'recovery', label: 'Tenho computador, cabo e um caminho de recuperação testável.', icon: FileWarning },
  { id: 'battery', label: 'O aparelho tem carga suficiente e não será interrompido durante um teste futuro.', icon: BatteryCharging },
];

const SOURCES = [
  { name: 'DFRoot', description: 'Documentação e código upstream', url: 'https://github.com/diabl0w/DFRoot' },
  { name: 'Root My Galaxy', description: 'Aplicação e catálogo de suporte', url: 'https://github.com/BuSung-dev/Root-My-Galaxy' },
  { name: 'Root My Galaxy Payloads', description: 'Perfis e artefatos por firmware', url: 'https://github.com/BuSung-dev/Root-My-Galaxy-Payloads' },
  { name: 'Magisk', description: 'Documentação oficial do projeto', url: 'https://github.com/topjohnwu/Magisk' },
];

export function SafetyPage() {
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const toggle = (id: string) => {
    setChecked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  return (
    <div className="page page--safety">
      <SectionHeader
        eyebrow="SEGURANÇA E ESCOPO"
        title="Poder pausar também é um recurso."
        description="Root muda a fronteira de segurança do aparelho. O projeto trata consentimento, rastreabilidade e recuperação como parte da engenharia."
      />

      <div className="safety-grid">
        <section className="checklist-card">
          <div className="checklist-card__heading">
            <div><div className="eyebrow eyebrow--small">ANTES DE UM TESTE REAL</div><h2>Checklist de preparação</h2></div>
            <span>{checked.size}/{CHECKLIST.length}</span>
          </div>
          <p>Esta lista é informativa nesta fase; marcar os itens não libera nenhum método.</p>
          <div className="checklist">
            {CHECKLIST.map((item) => {
              const Icon = item.icon;
              const isChecked = checked.has(item.id);
              return (
                <label key={item.id} className={isChecked ? 'is-checked' : ''}>
                  <input type="checkbox" checked={isChecked} onChange={() => toggle(item.id)} />
                  <span className="checklist__box">{isChecked && <Check size={15} />}</span>
                  <Icon size={19} />
                  <span>{item.label}</span>
                </label>
              );
            })}
          </div>
          {checked.size === CHECKLIST.length && (
            <div className="checklist-complete"><CheckCircle2 size={18} /> Preparação revisada. Continue seguindo os limites do perfil.</div>
          )}
        </section>

        <aside className="risk-card">
          <ShieldAlert size={27} />
          <div className="eyebrow eyebrow--small">RISCO NÃO É UM DETALHE</div>
          <h2>Um kernel não oferece “tentativa sem consequência”.</h2>
          <p>Exploração de memória e módulos específicos de firmware podem causar panic, bootloop, perda de dados e degradação da segurança.</p>
          <ul>
            <li>Não teste em aparelho de terceiros.</li>
            <li>Não use o único backup no próprio telefone.</li>
            <li>Não mantenha um patch antigo sem avaliar o risco.</li>
            <li>Não instale gestores ou módulos de origem duvidosa.</li>
          </ul>
        </aside>
      </div>

      <section className="scope-section">
        <div className="scope-section__heading"><Scale size={22} /><div><div className="eyebrow eyebrow--small">ESCOPO DESTE INCREMENTO</div><h2>O que o app faz — e o que não faz</h2></div></div>
        <div className="scope-columns">
          <div className="scope-column scope-column--yes">
            <h3><ShieldCheck size={18} /> Nesta fase</h3>
            <ul>
              <li><Check size={15} /> Lê propriedades públicas de build e kernel.</li>
              <li><Check size={15} /> Compara perfis com regras locais e conservadoras.</li>
              <li><Check size={15} /> Exporta um relatório sem identificadores únicos.</li>
              <li><Check size={15} /> Documenta fontes, requisitos e incertezas.</li>
            </ul>
          </div>
          <div className="scope-column scope-column--no">
            <h3><ShieldAlert size={18} /> Fora desta fase</h3>
            <ul>
              <li><X size={15} /> Executar exploits ou carregar módulos.</li>
              <li><X size={15} /> Desbloquear bootloader ou alterar Knox.</li>
              <li><X size={15} /> Gravar boot, AP, vbmeta ou outras partições.</li>
              <li><X size={15} /> Prometer compatibilidade por modelo semelhante.</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="sources-section">
        <div><div className="eyebrow eyebrow--small">REFERÊNCIAS ABERTAS</div><h2>Fontes para revisão</h2><p>Links levam aos projetos externos; suas licenças e instruções continuam sendo aplicáveis.</p></div>
        <div className="source-list">
          {SOURCES.map((source) => (
            <a key={source.url} href={source.url} target="_blank" rel="noreferrer">
              <span><strong>{source.name}</strong><small>{source.description}</small></span>
              <ArrowUpRight size={17} />
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
