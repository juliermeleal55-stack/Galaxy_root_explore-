import type { RootMethod } from '../types';

export const CATALOG_SNAPSHOT_DATE = '2026-10-29';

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
      'A cadeia V12 é derivada do DFRoot for S21 e integra KernelSU somente depois de uma prova independente de uid=0. Ela usa DirtyFrag, df_self Android 16/5.4 com vermagic HZH4 exato, hook libbase::StringPrintf em 0x17e20 e estágio de 1168 bytes em 0x2bb60. O preflight read-only e os offsets exatos abortam antes do primeiro patch; o trampoline permanece desarmado no settling e sua restauração continua obrigatória. A V11 reiniciou após o trigger e não obteve root. A hzh4.2 comprovou daemon e UID 0, mas reiniciou em native_cleanup antes do KernelSU. A hzh4.3 comprovou novamente UID 0 e o readback do trampoline, mas reiniciou antes de native_restore_quiesced, sem cleanup ou KernelSU. Não a repita. A hzh4.4 comprovou UID 0, mas reiniciou antes do FIFO externo e não deve ser repetida. A hzh4.5 comprovou exec direto, FIFO e UID 0, mas reiniciou após o primeiro gate dfWB e não deve ser repetida. A hzh4.6 eliminou as divergências e comprovou FIFO/UID 0, mas travou em tela azul antes do cleanup e exigiu reset manual; não a repita. A hzh4.7 restaurou o trampoline após UID 0, mas reiniciou antes de native_restore_quiesced, sem cleanup ou KernelSU; não a repita. A hzh4.8 executa os gates, tenta somente o núcleo KernelSU com 32601/UAPI 2/LKM e UID 0 antes do cleanup, depois restaura libbase, repete UID 0 e os gates e só então executa mounts/services e as provas finais. Cleanup continua obrigatório e não há validação física dessa ordem. Outras builds permanecem bloqueadas.',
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
        androidRelease: '16',
        sdk: '36',
        securityPatch: '2026-08-05',
        abi: 'arm64-v8a',
        verification: 'experimental-derived',
        adapterIntegrated: true,
      },
    ],
    requirements: [
      'SM-G990E/r9s, Android 16 e arm64-v8a',
      'Firmware G990EXXSOHZH4 e kernel 32179049 exatos',
      'Consentimento, backup, tela aberta e recuperação disponível',
      'KernelSU Manager me.weishu.kernelsu versionCode 32601 do port S21',
    ],
    risks: [
      'Falha de kernel, reinicialização, perda de dados ou encerramento de apps',
      'SELinux pode permanecer permissivo até o reboot',
      'Root temporário não equivale a bootloader desbloqueado',
      'A hzh4.7 reiniciou após restaurar o trampoline, sem cleanup/KernelSU; não a repita. A hzh4.8 ainda não foi validada fisicamente',
    ],
    persistence: 'Root e KernelSU temporários até o reboot, cada um com evidência própria; arquivos de suporte em /data/adb podem permanecer',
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
