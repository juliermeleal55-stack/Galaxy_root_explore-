import { ROOT_METHODS } from '../data/methods';
import type {
  DeviceField,
  DeviceInfo,
  FirmwareTarget,
  MethodEvaluation,
  RootMethod,
} from '../types';
import { getMissingFields, normalizeCodename, normalizeModel } from './device';

const EXPLOIT_FIELDS: DeviceField[] = [
  'model',
  'codename',
  'soc',
  'securityPatch',
  'firmware',
  'buildFingerprint',
  'kernelRelease',
  'kernelVersion',
];

const MAGISK_FIELDS: DeviceField[] = ['model', 'firmware', 'buildFingerprint', 'bootloader'];

function targetMatches(target: FirmwareTarget, device: DeviceInfo): boolean {
  const model = normalizeModel(device.model);
  const codename = normalizeCodename(device.codename);
  return (
    target.models.map(normalizeModel).includes(model) &&
    target.codenames.map(normalizeCodename).includes(codename) &&
    target.firmware === device.firmware.trim() &&
    target.kernelRelease === device.kernelRelease.trim() &&
    (!target.androidRelease || target.androidRelease === device.androidRelease.trim()) &&
    (!target.sdk || target.sdk === device.sdk.trim()) &&
    (!target.securityPatch || target.securityPatch === device.securityPatch.trim()) &&
    (!target.abi || target.abi === device.abi.trim()) &&
    (!target.buildFingerprint || target.buildFingerprint === device.buildFingerprint.trim())
  );
}

function evaluateGhostlock(device: DeviceInfo): MethodEvaluation {
  const model = normalizeModel(device.model);
  const missingFields = getMissingFields(device, EXPLOIT_FIELDS);

  if (!model) {
    return {
      methodId: 'ghostlock',
      status: 'needs-data',
      title: 'Modelo necessário',
      reason: 'A seleção depende de um alvo explícito de modelo, firmware e kernel.',
      missingFields,
      canExecute: false,
    };
  }

  if (model === 'SM-G990E' || normalizeCodename(device.codename) === 'r9s') {
    return {
      methodId: 'ghostlock',
      status: 'unsupported',
      title: 'Sem alvo para Exynos',
      reason: 'O catálogo upstream desta fotografia não contém SM-G990E/r9s. Perfis r9q são proibidos neste alvo.',
      missingFields,
      canExecute: false,
    };
  }

  return {
    methodId: 'ghostlock',
    status: 'unsupported',
    title: 'Nenhum perfil local',
    reason: 'Não há um alvo exato e verificado para este aparelho no catálogo local. Consulte o upstream sem forçar outro perfil.',
    missingFields,
    canExecute: false,
  };
}

function evaluateMethod(method: RootMethod, device: DeviceInfo): MethodEvaluation {
  if (method.id === 'ghostlock') return evaluateGhostlock(device);

  const requiredFields = method.id === 'magisk' ? MAGISK_FIELDS : EXPLOIT_FIELDS;
  const missingFields = getMissingFields(device, requiredFields);
  const model = normalizeModel(device.model);
  const codename = normalizeCodename(device.codename);

  if (!model) {
    return {
      methodId: method.id,
      status: 'needs-data',
      title: 'Diagnóstico necessário',
      reason: 'Leia ou informe o aparelho antes de avaliar qualquer método.',
      missingFields,
      canExecute: false,
    };
  }

  if (!method.supportedModels.map(normalizeModel).includes(model)) {
    return {
      methodId: method.id,
      status: 'unsupported',
      title: 'Fora do escopo inicial',
      reason: `Este incremento avalia somente SM-G990E; ${model} não será tratado como equivalente.`,
      missingFields,
      canExecute: false,
    };
  }

  if (!codename) {
    return {
      methodId: method.id,
      status: 'needs-data',
      title: 'Confirme o codinome',
      reason: 'O modelo sugere S21 FE Exynos, mas r9s precisa ser confirmado pelo diagnóstico.',
      missingFields,
      canExecute: false,
    };
  }

  if (!method.supportedCodenames.map(normalizeCodename).includes(codename)) {
    return {
      methodId: method.id,
      status: 'unsupported',
      title: 'Variante incompatível',
      reason: `${model}/${codename} não corresponde ao alvo SM-G990E/r9s desta fase.`,
      missingFields,
      canExecute: false,
    };
  }

  const matchedTarget = method.targets.find((target) => targetMatches(target, device));
  if (matchedTarget?.adapterIntegrated && ['device-tested', 'community-reported', 'experimental-derived'].includes(matchedTarget.verification)) {
    const communityOnly = matchedTarget.verification === 'community-reported';
    const derived = matchedTarget.verification === 'experimental-derived';
    return {
      methodId: method.id,
      status: 'ready',
      title: derived ? 'Port derivado não validado' : communityOnly ? 'Executor experimental disponível' : 'Perfil verificado',
      reason: derived
        ? 'Firmware e kernel correspondem ao port HZH4 V12 derivado. A hzh4.7 comprovou UID 0 e restaurou o trampoline, mas reiniciou antes da quiescência, sem cleanup ou KernelSU; não a repita. A hzh4.8 tenta somente o núcleo KernelSU após os gates e antes do cleanup, mantém a restauração obrigatória e repete UID 0/gates antes da finalização. A ordem foi verificada estaticamente, mas estabilidade, cleanup e KernelSU ainda não foram validados fisicamente.'
        : communityOnly
          ? 'Firmware e kernel correspondem ao alvo com evidência comunitária. Execute somente com preflight nativo.'
          : 'Há correspondência exata e validação em aparelho. Execute somente com preflight nativo.',
      missingFields,
      matchedTarget,
      canExecute: true,
    };
  }

  if (method.id === 'magisk') {
    if (missingFields.length > 0) {
      return {
        methodId: method.id,
        status: 'needs-data',
        title: 'Requisitos pendentes',
        reason: 'Complete os dados e confirme se esta versão do One UI permite desbloqueio oficial.',
        missingFields,
        canExecute: false,
      };
    }
    return {
      methodId: method.id,
      status: 'manual',
      title: 'Rota manual para revisão',
      reason: 'A viabilidade depende do desbloqueio oficial e do firmware AP exato; nada é executado pelo app.',
      missingFields,
      canExecute: false,
    };
  }

  return {
    methodId: method.id,
    status: 'research',
    title: 'Em pesquisa',
    reason: device.firmware
      ? `Não existe executor integrado para ${device.firmware} com este kernel. Não tente um perfil aproximado.`
      : 'A família é o foco da pesquisa, mas ainda faltam um port específico e validação no firmware exato.',
    missingFields,
    matchedTarget,
    canExecute: false,
  };
}

export function evaluateDevice(device: DeviceInfo): MethodEvaluation[] {
  return ROOT_METHODS.map((method) => evaluateMethod(method, device));
}

export function evaluateMethodById(device: DeviceInfo, methodId: RootMethod['id']): MethodEvaluation {
  const method = ROOT_METHODS.find((candidate) => candidate.id === methodId);
  if (!method) throw new Error(`Método desconhecido: ${methodId}`);
  return evaluateMethod(method, device);
}
