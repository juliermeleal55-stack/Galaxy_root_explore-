import { Check, Cpu, Fingerprint, Info, Smartphone } from 'lucide-react';
import type { DeviceInfo, DeviceSource } from '../types';
import { getDeviceCompleteness, getDeviceFamily } from '../lib/device';

const SOURCE_LABELS: Record<DeviceSource, string> = {
  android: 'Lido neste Android',
  adb: 'Importado via ADB',
  manual: 'Preenchimento manual',
  'base-profile': 'Perfil-base · dados parciais',
};

export function DeviceSummary({ device, source }: { device: DeviceInfo; source: DeviceSource }) {
  const completeness = getDeviceCompleteness(device);
  const radius = 31;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - completeness.percent / 100);

  return (
    <section className="device-summary" aria-labelledby="device-summary-title">
      <div className="device-summary__top">
        <div className="device-summary__identity">
          <span className="device-summary__phone" aria-hidden="true">
            <Smartphone size={25} strokeWidth={1.5} />
          </span>
          <div>
            <div className="eyebrow eyebrow--small">APARELHO EM ANÁLISE</div>
            <h2 id="device-summary-title">{getDeviceFamily(device)}</h2>
            <p>{device.model || 'Modelo pendente'} {device.codename && <><span>·</span> <code>{device.codename}</code></>}</p>
          </div>
        </div>
        <div className="completeness" title={`${completeness.present} de ${completeness.total} campos essenciais`}>
          <svg viewBox="0 0 76 76" role="img" aria-label={`Perfil ${completeness.percent}% completo`}>
            <circle className="completeness__track" cx="38" cy="38" r={radius} />
            <circle
              className="completeness__value"
              cx="38"
              cy="38"
              r={radius}
              strokeDasharray={circumference}
              strokeDashoffset={offset}
            />
          </svg>
          <div><strong>{completeness.percent}</strong><span>%</span></div>
        </div>
      </div>

      <div className="device-summary__facts">
        <div>
          <span><Cpu size={15} /> Chipset</span>
          <strong>{device.soc || 'Não informado'}</strong>
        </div>
        <div>
          <span><Info size={15} /> Software</span>
          <strong>{device.androidRelease ? `Android ${device.androidRelease}` : 'Não informado'}</strong>
          <small>{device.securityPatch || 'Patch pendente'}</small>
        </div>
        <div className="device-summary__firmware">
          <span><Fingerprint size={15} /> Firmware</span>
          <strong>{device.firmware || 'Aguardando coleta'}</strong>
          <small>{device.kernelRelease || 'Kernel pendente'}</small>
        </div>
      </div>

      <div className="device-summary__footer">
        <span><Check size={14} /> {SOURCE_LABELS[source]}</span>
        <span>{completeness.present}/{completeness.total} campos essenciais</span>
      </div>
    </section>
  );
}
