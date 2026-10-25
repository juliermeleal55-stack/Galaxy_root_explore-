import type { RootMethod } from '../types';

export const CATALOG_SNAPSHOT_DATE = '2026-10-24';

/**
 * Catálogo deliberadamente pequeno e auditável. Um modelo semelhante nunca é
 * tratado como um alvo de firmware. O catálogo não inventa alvos nem libera perfis aproximados.
 */
export const ROOT_METHODS: RootMethod[] = [
  {
    id: 'dfroot',
    name: 'DFRoot / DirtyFrag',
    shortName: 'DFRoot',
    vulnerability: 'CVE-2026-43284',
    kind: 'temporary-exploit',
    maturity: 'research',
    summary: 'Port experimental derivado somente para o firmware HZH4.',
    description:
      'A cadeia é derivada do DFRoot for S21 e usa DirtyFrag, daemon uid=0 e KernelSU. O port HZH4 reutiliza o resolver em runtime e altera somente o vermagic dos módulos 5.4, com seleção Android 16 e guarda de tamanho do alvo vendor. A V6 passou pela espera desarmada e chegou ao mutex /dev/df, mas reiniciou antes de confirmar df_self ou daemon; a V7 persiste checkpoints dos marcadores pós-hook com poll inicial de 1 ms, sem root validado. GYI3 e todas as outras builds permanecem bloqueados.',
    sourceUrl: 'https://github.com/kurtulusakyuz/dfroot-s21',
    sourceLabel: 'kurtulusakyuz/dfroot-s21',
    supportedModels: ['SM-G990E'],
    supportedCodenames: ['r9s'],
    targets: [
      {
        id: 'r9s-G990EXXSOHZH4-dirtyfrag',
        models: ['SM-G990E'],
        codenames: ['r9s'],
        firmware: 'G990EXXSOHZH4',
        kernelRelease: '5.4.242-32179049-abG990EXXSOHZH4',
        verification: 'experimental-derived',
        adapterIntegrated: true,
      },
    ],
    requirements: [
      'SM-G990E/r9s, Android 16 e arm64-v8a',
      'Firmware G990EXXSOHZH4 e kernel 32179049 exatos',
      'KernelSU Manager compatível, versionCode 32601',
      'Consentimento, backup, tela aberta e recuperação disponível',
    ],
    risks: [
      'Falha de kernel, reinicialização, perda de dados ou encerramento de apps',
      'SELinux pode permanecer permissivo até o reboot',
      'Root temporário não equivale a bootloader desbloqueado',
      'Arquivos de suporte do KernelSU podem permanecer em /data/adb',
    ],
    persistence: 'Root/módulo até o reboot; arquivos de suporte podem persistir em /data/adb',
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
