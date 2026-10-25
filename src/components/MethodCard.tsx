import { ArrowUpRight, ChevronDown, CircleAlert, LockKeyhole } from 'lucide-react';
import { useState } from 'react';
import type { MethodEvaluation, RootMethod } from '../types';
import { DEVICE_FIELD_LABELS } from '../lib/device';
import { StatusBadge } from './StatusBadge';

interface MethodCardProps {
  method: RootMethod;
  evaluation?: MethodEvaluation;
  compact?: boolean;
  onOpen?: () => void;
}

export function MethodCard({ method, evaluation, compact = false, onOpen }: MethodCardProps) {
  const [expanded, setExpanded] = useState(false);
  const status = evaluation?.status ?? 'needs-data';

  return (
    <article className={`method-card ${compact ? 'method-card--compact' : ''}`}>
      <div className="method-card__header">
        <div className={`method-card__icon method-card__icon--${method.id}`} aria-hidden="true">
          {method.id === 'magisk' ? <LockKeyhole size={20} /> : <span>{method.id === 'dfroot' ? 'DF' : 'GL'}</span>}
        </div>
        <StatusBadge status={status} />
      </div>
      <div className="method-card__body">
        {method.vulnerability && <span className="method-card__cve">{method.vulnerability}</span>}
        <h3>{method.name}</h3>
        <p>{evaluation?.reason ?? method.summary}</p>
      </div>

      {compact ? (
        <button className="text-link" type="button" onClick={onOpen}>
          Ver análise <ArrowUpRight size={15} />
        </button>
      ) : (
        <>
          <div className="method-card__meta">
            <span>{method.persistence}</span>
            <span>{evaluation?.canExecute ? 'Executor na tela Root' : 'Execução indisponível'}</span>
          </div>
          {evaluation && evaluation.missingFields.length > 0 && status !== 'unsupported' && (
            <div className="method-card__missing">
              <span>Pendências: </span>
              {evaluation.missingFields.slice(0, 3).map((field) => DEVICE_FIELD_LABELS[field]).join(' · ')}
              {evaluation.missingFields.length > 3 && ` +${evaluation.missingFields.length - 3}`}
            </div>
          )}
          <button
            className="method-card__toggle"
            type="button"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
          >
            Requisitos e riscos
            <ChevronDown size={17} className={expanded ? 'is-rotated' : ''} />
          </button>
          {expanded && (
            <div className="method-card__details">
              <p className="method-card__description">{method.description}</p>
              <h4>Antes de qualquer uso</h4>
              <ul>{method.requirements.map((item) => <li key={item}>{item}</li>)}</ul>
              <div className="risk-note">
                <CircleAlert size={17} />
                <div><strong>Riscos</strong><ul>{method.risks.map((item) => <li key={item}>{item}</li>)}</ul></div>
              </div>
              <a href={method.sourceUrl} target="_blank" rel="noreferrer" className="source-link">
                Fonte: {method.sourceLabel} <ArrowUpRight size={14} />
              </a>
            </div>
          )}
        </>
      )}
    </article>
  );
}
