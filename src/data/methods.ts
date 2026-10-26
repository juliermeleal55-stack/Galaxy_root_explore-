import type { RootMethod } from '../types';

export const CATALOG_SNAPSHOT_DATE = '2026-10-25';

/** A model or KMI resemblance never authorizes another firmware target. */
export const ROOT_METHODS: RootMethod[] = [
  {
    id: 'dfroot',
    name: 'DFRoot / DirtyFrag',
    shortName: 'DFRoot',
    vulnerability: 'CVE-2026-43284',
    kind: 'temporary-exploit',
    maturity: 'research',
    summary: 'Teste experimental separado para SM-S926B/EZIF; a tentativa física falhou no DirtyFrag.',
    description:
      'A cadeia 0.3.3 usa DirtyFrag, daemon uid=0 e KernelSU 32687. O df_self android14-6.1 preserva seu binário original e adapta somente .modinfo em memória para o release completo lido no aparelho. O KernelSU usa o par oficial ksud/kko: ksud insmod síncrono, debug info e install/estágios; não usa o insmod da plataforma. O teste físico EZIF falhou no patch #1 do DirtyFrag, antes do root e do KernelSU; outros modelos e firmwares permanecem bloqueados.',
    sourceUrl: 'https://github.com/kurtulusakyuz/dfroot-s21',
    sourceLabel: 'DFRoot S21 + diabl0w/KernelSU samsung-v2.2',
    supportedModels: ['SM-S926B'],
    supportedCodenames: ['e2s'],
    targets: [
      {
        id: 'e2s-S926BXXUHEZIF-dirtyfrag',
        models: ['SM-S926B'],
        codenames: ['e2s'],
        firmware: 'S926BXXUHEZIF',
        kernelRelease: '6.1.162-android14-11',
        kernelReleasePrefix: true,
        androidRelease: '17',
        sdk: '37',
        abi: 'arm64-v8a',
        verification: 'experimental-derived',
        adapterIntegrated: true,
      },
    ],
    requirements: [
      'SM-S926B/e2s, Android 17/API 37 e arm64-v8a',
      'Firmware S926BXXUHEZIF e KMI 6.1.162-android14-11',
      'KernelSU Manager Samsung compatível, versionCode 32687',
      'Consentimento, backup, tela aberta e recuperação disponível',
    ],
    risks: [
      'Falha de kernel, reinicialização, perda de dados ou encerramento de apps',
      'A adaptação de vermagic não comprova imports, ABI, CFI, DEFEX, RKP ou SELinux',
      'SELinux pode permanecer permissivo até o reboot',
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
    summary: 'Nenhum payload externo EZIF foi integrado ou validado.',
    description:
      'O Root My Galaxy possui documentação E2S para outra build, mas isso não estabelece compatibilidade com S926BXXUHEZIF. Este build não executa payloads GhostLock nem reutiliza o perfil DZDR.',
    sourceUrl: 'https://github.com/BuSung-dev/Root-My-Galaxy',
    sourceLabel: 'BuSung-dev/Root-My-Galaxy',
    supportedModels: [],
    supportedCodenames: [],
    unsupportedModels: ['SM-S926B'],
    targets: [],
    requirements: [
      'Um alvo EZIF publicado e verificado no catálogo upstream',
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
    supportedModels: ['SM-S926B'],
    supportedCodenames: ['e2s'],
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
