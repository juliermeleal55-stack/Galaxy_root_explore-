import { Box, Cable, FileBox, LockKeyhole, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { BootImageLab } from '../components/BootImageLab';
import { SectionHeader } from '../components/SectionHeader';
import { UsbSurfaceLab } from '../components/UsbSurfaceLab';

export function BootLabPage({ onNotify }: { onNotify: (message: string) => void }) {
  const [tab, setTab] = useState<'boot' | 'usb'>('boot');

  return (
    <div className="page page--bootlab">
      <SectionHeader
        eyebrow="BOOT LAB · SANDBOX LOCAL"
        title="Explore a imagem. Preserve o aparelho."
        description="Uma bancada isolada para estudar boot.img e mapear a superfície ADB autorizada do S21 FE, sem executar o conteúdo analisado."
        action={<span className="glass-pill"><Sparkles size={14} /> Nova experiência Glass</span>}
      />

      <div className="lab-workspace-bar">
        <div className="lab-tabs" role="tablist" aria-label="Modos do Boot Lab">
          <button type="button" role="tab" aria-selected={tab === 'boot'} className={tab === 'boot' ? 'is-active' : ''} onClick={() => setTab('boot')}>
            <FileBox size={17} /><span>Boot Image</span><small>Análise estática</small>
          </button>
          <button type="button" role="tab" aria-selected={tab === 'usb'} className={tab === 'usb' ? 'is-active' : ''} onClick={() => setTab('usb')}>
            <Cable size={17} /><span>Superfície ADB</span><small>Somente leitura</small>
          </button>
        </div>
        <div className="lab-workspace-status"><span><i /> SM-G990E / r9s</span><span><LockKeyhole size={13} /> 0 uploads</span><span><Box size={13} /> Não emulado</span></div>
      </div>

      {tab === 'boot' ? <BootImageLab onNotify={onNotify} /> : <UsbSurfaceLab onNotify={onNotify} />}
    </div>
  );
}
