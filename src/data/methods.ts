import type { RootMethod } from '../types';

export const CATALOG_SNAPSHOT_DATE = '2026-10-25';

/**
 * Catálogo deliberadamente pequeno e auditável. Um modelo semelhante nunca é
 * tratado como um alvo de firmware. Não há payloads ou offsets neste repositório.
 */
export const ROOT_METHODS: RootMethod[] = [
  {
    id: 'dfroot',
    name: 'DFRoot / DirtyFrag',
    shortName: 'DFRoot',
    vulnerability: 'CVE-2026-43284',
    kind: 'temporary-exploit',
    maturity: 'research',
    summary: 'Linha de pesquisa prioritária para o S21 FE Exynos.',
    description:
      'O DFRoot upstream é uma ferramenta de root temporário baseada em DirtyFrag. O suporte ao r9s depende de um port e de artefatos específicos para o kernel Samsung; o projeto genérico, sozinho, não comprova compatibilidade com este aparelho.',
    sourceUrl: 'https://github.com/diabl0w/DFRoot',
    sourceLabel: 'diabl0w/DFRoot',
    supportedModels: ['SM-G990E'],
    supportedCodenames: ['r9s'],
    targets: [],
    requirements: [
      'Confirmar SM-G990E e codinome r9s',
      'Coletar fingerprint, firmware e /proc/version completos',
      'Port do módulo para o kernel exato, com mitigações Samsung verificadas',
      'Validação em aparelho autorizado, com recuperação disponível',
    ],
    risks: [
      'Falha de kernel, reinicialização ou perda de dados',
      'Root temporário não equivale a bootloader desbloqueado',
      'Nenhum módulo de outro firmware deve ser reutilizado',
    ],
    persistence: 'Temporário; não persiste após reboot',
    snapshotDate: CATALOG_SNAPSHOT_DATE,
  },
  {
    id: 'ghostlock',
    name: 'Root My Galaxy / GhostLock',
    shortName: 'Root My Galaxy',
    vulnerability: 'CVE-2026-43499',
    kind: 'temporary-exploit',
    maturity: 'external',
    summary: 'Não usar perfis Snapdragon no S21 FE Exynos.',
    description:
      'O Root My Galaxy seleciona payloads por modelo e kernel. O catálogo upstream consultado não possui um alvo para SM-G990E/r9s. Perfis de SM-G990B, SM-G990B2 ou de outros Galaxy não são intercambiáveis.',
    sourceUrl: 'https://github.com/BuSung-dev/Root-My-Galaxy',
    sourceLabel: 'BuSung-dev/Root-My-Galaxy',
    supportedModels: [],
    supportedCodenames: [],
    unsupportedModels: ['SM-G990E'],
    targets: [],
    requirements: [
      'Um alvo r9s publicado e verificado no catálogo upstream',
      'Correspondência exata de modelo, kernel e firmware',
      'Integração e revisão de artefatos antes de qualquer execução',
    ],
    risks: [
      'Offsets ou payloads de outro kernel podem causar panic e corrupção',
      'Patch de segurança altera a aplicabilidade da vulnerabilidade',
      'Sem perfil exato, a única decisão segura é não executar',
    ],
    persistence: 'Temporário; depende de perfil exato',
    snapshotDate: CATALOG_SNAPSHOT_DATE,
  },
  {
    id: 'magisk',
    name: 'Magisk + bootloader',
    shortName: 'Magisk',
    kind: 'bootloader',
    maturity: 'manual',
    summary: 'Rota tradicional, manual e condicionada ao desbloqueio.',
    description:
      'A rota persistente convencional usa o firmware AP exatamente correspondente e uma imagem processada pelo Magisk. Exige que a variante e a versão do One UI permitam desbloqueio; este app não desbloqueia nem grava partições.',
    sourceUrl: 'https://github.com/topjohnwu/Magisk',
    sourceLabel: 'topjohnwu/Magisk',
    supportedModels: ['SM-G990E'],
    supportedCodenames: ['r9s'],
    targets: [],
    requirements: [
      'Bootloader oficialmente desbloqueável e backup completo',
      'Firmware AP idêntico ao instalado no aparelho',
      'Leitura da documentação atual do Magisk e do procedimento Samsung',
      'Computador, cabo e recuperação de firmware disponíveis',
    ],
    risks: [
      'Desbloqueio normalmente apaga os dados',
      'Knox, garantia e recursos Samsung podem ser afetados',
      'One UI recente pode não oferecer desbloqueio; não presumir suporte',
      'Flash incorreto pode tornar o aparelho inicializável apenas via recuperação',
    ],
    persistence: 'Persistente após instalação correta',
    snapshotDate: CATALOG_SNAPSHOT_DATE,
  },
];

export const METHOD_BY_ID = Object.fromEntries(
  ROOT_METHODS.map((method) => [method.id, method]),
) as Record<RootMethod['id'], RootMethod>;
