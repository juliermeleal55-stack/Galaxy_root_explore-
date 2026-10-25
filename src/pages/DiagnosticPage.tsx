import {
  Braces,
  Check,
  ChevronRight,
  Clipboard,
  Download,
  FileJson,
  Info,
  Laptop,
  LoaderCircle,
  LockKeyhole,
  ScanLine,
  ShieldCheck,
  Smartphone,
  TerminalSquare,
  Upload,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent, ReactNode } from 'react';
import { SectionHeader } from '../components/SectionHeader';
import {
  DEVICE_FIELD_LABELS,
  EMPTY_DEVICE,
  ESSENTIAL_FIELDS,
  getDeviceCompleteness,
  getMissingFields,
} from '../lib/device';
import { createDeviceReport, downloadReport, parseDeviceImport } from '../lib/report';
import { isNativeAndroid } from '../plugins/deviceInfo';
import type { DeviceField, DeviceInfo, DeviceSource } from '../types';

interface DiagnosticPageProps {
  device: DeviceInfo | null;
  source: DeviceSource;
  busy: boolean;
  onReadNative: () => void;
  onApply: (device: DeviceInfo, source: DeviceSource) => void;
  onUseBase: () => void;
  onNotify: (message: string) => void;
}

function Field({ label, field, value, onChange, placeholder, mono = false, wide = false, textarea = false }: {
  label: string;
  field: DeviceField;
  value: string;
  onChange: (field: DeviceField, value: string) => void;
  placeholder: string;
  mono?: boolean;
  wide?: boolean;
  textarea?: boolean;
}) {
  const id = `device-${field}`;
  const essential = ESSENTIAL_FIELDS.includes(field);
  return (
    <label className={`form-field ${wide ? 'form-field--wide' : ''}`} htmlFor={id}>
      <span>{label}{essential && <i title="Campo essencial">*</i>}</span>
      {textarea ? (
        <textarea
          id={id}
          className={mono ? 'is-mono' : ''}
          value={value}
          onChange={(event) => onChange(field, event.target.value)}
          placeholder={placeholder}
          rows={3}
          spellCheck={false}
        />
      ) : (
        <input
          id={id}
          className={mono ? 'is-mono' : ''}
          value={value}
          onChange={(event) => onChange(field, event.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
        />
      )}
    </label>
  );
}

function FormSection({ icon, title, description, children }: {
  icon: ReactNode;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="form-section">
      <div className="form-section__heading">
        <span>{icon}</span>
        <div><h2>{title}</h2><p>{description}</p></div>
      </div>
      <div className="form-section__fields">{children}</div>
    </section>
  );
}

export function DiagnosticPage({
  device,
  source,
  busy,
  onReadNative,
  onApply,
  onUseBase,
  onNotify,
}: DiagnosticPageProps) {
  const [draft, setDraft] = useState<DeviceInfo>(device ?? EMPTY_DEVICE);
  const fileInput = useRef<HTMLInputElement>(null);
  const native = isNativeAndroid();
  const completeness = getDeviceCompleteness(draft);
  const missing = getMissingFields(draft);

  useEffect(() => {
    if (device) setDraft(device);
  }, [device]);

  const updateField = (field: DeviceField, value: string) => {
    setDraft((current) => ({ ...current, [field]: value }));
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onApply(draft, 'manual');
    onNotify('Perfil analisado. Nenhum método foi executado.');
  };

  const importFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      if (file.size > 512 * 1024) throw new Error('O arquivo excede o limite de 512 KB.');
      const parsed = parseDeviceImport(await file.text());
      onApply(parsed, 'adb');
      onNotify('Diagnóstico importado e analisado localmente.');
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'Não foi possível importar o arquivo.');
    } finally {
      input.value = '';
    }
  };

  const copyCollector = async () => {
    const command = 'python3 scripts/collect_device_info.py --output diagnostic.json';
    try {
      await navigator.clipboard.writeText(command);
      onNotify('Comando do coletor copiado.');
    } catch {
      onNotify(`Execute no projeto: ${command}`);
    }
  };

  return (
    <div className="page page--diagnostic">
      <SectionHeader
        eyebrow="DIAGNÓSTICO LOCAL"
        title="Um perfil exato, nada além."
        description="Colete somente os dados necessários para compatibilidade. A análise acontece neste dispositivo, sem enviar o relatório."
        action={
          <button className="button button--secondary" type="button" onClick={() => fileInput.current?.click()}>
            <Upload size={17} /> Importar JSON
          </button>
        }
      />
      <input ref={fileInput} type="file" accept="application/json,.json" onChange={importFile} hidden />

      <div className="privacy-banner">
        <ShieldCheck size={20} />
        <div><strong>Privacidade por desenho</strong><span>Sem IMEI, número de série, contas, lista de apps ou identificadores únicos.</span></div>
        <span className="privacy-banner__tag">SOMENTE NESTA SESSÃO</span>
      </div>

      <div className="collection-grid">
        <button className={`collection-option ${native ? 'is-available' : ''}`} type="button" onClick={onReadNative} disabled={busy}>
          <span className="collection-option__icon"><Smartphone size={21} /></span>
          <span><strong>Ler este Android</strong><small>{native ? 'Disponível neste dispositivo' : 'Requer o aplicativo Android'}</small></span>
          {busy ? <LoaderCircle className="spin" size={18} /> : <ChevronRight size={18} />}
        </button>
        <button className="collection-option" type="button" onClick={copyCollector}>
          <span className="collection-option__icon"><TerminalSquare size={21} /></span>
          <span><strong>Coletar via ADB</strong><small>Copiar comando somente leitura</small></span>
          <Clipboard size={17} />
        </button>
        <button className="collection-option" type="button" onClick={() => document.getElementById('device-model')?.focus()}>
          <span className="collection-option__icon"><Braces size={21} /></span>
          <span><strong>Preencher manualmente</strong><small>Para dados que você já possui</small></span>
          <ChevronRight size={18} />
        </button>
      </div>

      <div className="diagnostic-layout">
        <form className="device-form" onSubmit={submit}>
          <FormSection icon={<Smartphone size={19} />} title="Identidade do hardware" description="Modelo comercial não substitui o codinome.">
            <Field label="Modelo" field="model" value={draft.model} onChange={updateField} placeholder="SM-G990E" mono />
            <Field label="Codinome" field="codename" value={draft.codename} onChange={updateField} placeholder="r9s" mono />
            <Field label="Chipset / SoC" field="soc" value={draft.soc} onChange={updateField} placeholder="Exynos 2100" />
            <Field label="ABI" field="abi" value={draft.abi} onChange={updateField} placeholder="arm64-v8a" mono />
          </FormSection>

          <FormSection icon={<Laptop size={19} />} title="Software e build" description="Copie os valores sem abreviar ou arredondar.">
            <Field label="Android" field="androidRelease" value={draft.androidRelease} onChange={updateField} placeholder="16" mono />
            <Field label="API / SDK" field="sdk" value={draft.sdk} onChange={updateField} placeholder="36" mono />
            <Field label="Patch de segurança" field="securityPatch" value={draft.securityPatch} onChange={updateField} placeholder="AAAA-MM-DD" mono />
            <label className="form-field" htmlFor="device-bootloader">
              <span>Bootloader</span>
              <select id="device-bootloader" value={draft.bootloader} onChange={(event) => updateField('bootloader', event.target.value)}>
                <option value="">Desconhecido</option>
                <option value="locked">Bloqueado</option>
                <option value="unlocked">Desbloqueado</option>
                <option value="unknown">Não exposto pelo sistema</option>
              </select>
            </label>
            <Field label="Build ID" field="buildId" value={draft.buildId} onChange={updateField} placeholder="ro.build.id" mono wide />
            <Field label="Firmware / incremental" field="firmware" value={draft.firmware} onChange={updateField} placeholder="G990E…" mono wide />
            <Field label="Build fingerprint" field="buildFingerprint" value={draft.buildFingerprint} onChange={updateField} placeholder="samsung/r9s…:user/release-keys" mono wide textarea />
          </FormSection>

          <FormSection icon={<FileJson size={19} />} title="Kernel em execução" description="A versão completa ajuda a diferenciar builds com o mesmo uname -r.">
            <Field label="uname -r" field="kernelRelease" value={draft.kernelRelease} onChange={updateField} placeholder="5.4…-abG990E…" mono wide />
            <Field label="/proc/version" field="kernelVersion" value={draft.kernelVersion} onChange={updateField} placeholder="Linux version …" mono wide textarea />
          </FormSection>

          <div className="form-actions">
            <button className="button button--primary" type="submit"><ScanLine size={18} /> Analisar este perfil</button>
            <button className="button button--ghost" type="button" onClick={onUseBase}>Restaurar perfil-base</button>
          </div>
        </form>

        <aside className="diagnostic-report">
          <div className="diagnostic-report__heading">
            <span>RESUMO DO PERFIL</span>
            <strong>{completeness.percent}%</strong>
          </div>
          <div className="progress-bar"><i style={{ width: `${completeness.percent}%` }} /></div>
          <p>{completeness.present} de {completeness.total} campos essenciais preenchidos.</p>

          <div className="diagnostic-report__status">
            {missing.length === 0 ? <Check size={17} /> : <Info size={17} />}
            <div>
              <strong>{missing.length === 0 ? 'Dados essenciais completos' : 'Ainda não é um perfil de firmware'}</strong>
              <span>{missing.length === 0 ? 'A completude não certifica compatibilidade.' : 'Complete os itens abaixo para a próxima revisão.'}</span>
            </div>
          </div>

          {missing.length > 0 && (
            <ul className="missing-list">
              {missing.map((field) => <li key={field}><span />{DEVICE_FIELD_LABELS[field]}</li>)}
            </ul>
          )}

          <div className="diagnostic-report__notice">
            <LockKeyhole size={16} />
            <p>Este formulário apenas diagnostica e não executa <code>su</code>. A cadeia autorizada fica isolada na tela Root.</p>
          </div>

          <button
            className="button button--secondary button--full"
            type="button"
            onClick={() => {
              downloadReport(createDeviceReport(draft, source));
              onNotify('Relatório JSON gerado localmente.');
            }}
          >
            <Download size={17} /> Exportar relatório
          </button>
          <small>O arquivo pode conter detalhes do firmware. Compartilhe somente quando necessário.</small>
        </aside>
      </div>
    </div>
  );
}
