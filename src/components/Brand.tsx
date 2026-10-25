import { Orbit } from 'lucide-react';

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`brand ${compact ? 'brand--compact' : ''}`} aria-label="Galaxy Root Explore">
      <span className="brand__mark" aria-hidden="true">
        <Orbit size={compact ? 23 : 27} strokeWidth={1.7} />
        <i />
      </span>
      <span className="brand__text">
        <strong>Galaxy Root</strong>
        <span>Explore</span>
      </span>
    </div>
  );
}
