import {
  CircleDashed,
  CircleSlash2,
  FlaskConical,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import type { CompatibilityStatus } from '../types';

const STATUS_LABELS: Record<CompatibilityStatus, string> = {
  ready: 'Perfil verificado',
  research: 'Em pesquisa',
  manual: 'Rota manual',
  unsupported: 'Não indicado',
  'needs-data': 'Dados insuficientes',
};

const STATUS_ICONS = {
  ready: ShieldCheck,
  research: FlaskConical,
  manual: Wrench,
  unsupported: CircleSlash2,
  'needs-data': CircleDashed,
};

export function StatusBadge({ status, label }: { status: CompatibilityStatus; label?: string }) {
  const Icon = STATUS_ICONS[status];
  return (
    <span className={`status-badge status-badge--${status}`}>
      <Icon size={13} strokeWidth={2} aria-hidden="true" />
      {label ?? STATUS_LABELS[status]}
    </span>
  );
}
