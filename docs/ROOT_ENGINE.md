# Root Engine — S21 FE HZH4 experimental

## Estado

A versão 0.3.7 integra uma tentativa **experimental e sem root físico validado** para SM-G990E/HZH4, derivada de `kurtulusakyuz/dfroot-s21`, commit `5770730529430497d964dba91591df279e994c81`. A V6 passou pela espera desarmada e pela ativação, mas reiniciou depois do mutex `/dev/df`, sem confirmar `df_self`, daemon ou KernelSU. Esta versão consulta os seis marcadores reais imediatamente, usa 1 ms nos primeiros 250 ms e grava um checkpoint durável para cada um. Isso melhora a localização da falha, não declara root nem panic corrigido.

O Root My Galaxy/GhostLock não é o executor desta versão. Nenhum payload de outro aparelho é reutilizado.

## Alvo imutável

O plugin nativo aceita somente:

```text
Build.MODEL                  SM-G990E
Build.DEVICE                 r9s
Build.VERSION.INCREMENTAL    G990EXXSOHZH4
uname -r                     5.4.242-32179049-abG990EXXSOHZH4
Build.VERSION.RELEASE        16
SDK                          36
ABI principal                arm64-v8a
KernelSU manager             me.weishu.kernelsu / versionCode 32601
```

Qualquer campo divergente impede `RootEngine.start`. O JavaScript não pode substituir esses valores. O release é lido sem root por `os.version`, com fallback para `/proc/sys/kernel/osrelease` e `/system/bin/uname -r`; vazio continua bloqueado. GYI3/Android 15, outros kernels e outros modelos permanecem bloqueados.

## Sequência

1. Clique do usuário, que também registra o consentimento, e app em primeiro plano.
2. Nova avaliação nativa do alvo e do gerenciador.
3. Verificação de tentativa anterior no mesmo boot.
4. Seleção nativa exata de Android 16/5.4, sem fallback de Android.
5. DirtyFrag/page-cache e patches temporários, com alvo FLAC confirmado pelo inventário HZH4 e probe nativo do último bloco antes da escrita.
6. Shellcode `libc++` preparado e verificado com o trampolim ainda desarmado; contagem stray registrada.
7. Espera da page-cache em `native_settle_pages`; qualquer marcador `/dev/df*` encontrado ao final dessa janela provoca abort.
8. `native_arm_hook` instala o trampolim e `native_hook_armed` confirma o readback, sem sleep antes do disparo.
9. Somente no checkpoint `native_df_self_insmod`, o gate único inicia o tráfego de propriedades e o `insmod` explícito.
10. Poll imediato dos marcadores `df`, `dfH`, `dfWB`, `dfr0/dfr1` e `dfm0`, a cada 1 ms no início, com fases persistentes; depois probe `uid=0` e `id`.
11. Novo guard de foreground, KernelSU, montagens e serviços; encerramento da janela e restauração nativa.

Cada mensagem é anexada ao log privado e liberada imediatamente, com `fsync` periódico e obrigatório nos checkpoints. A última fase usa um pequeno snapshot com boot ID, regravado no mesmo inode e sincronizado para não ficar atrás do log após um panic. Após um reboot, `getSavedLog` restaura o conteúdo na mesma caixa e o status informa a fase interrompida. O diário não executa comandos, não inicia em background e não envia telemetria.

A UI só apresenta “Root ativo” quando daemon/root e KernelSU estão presentes. Não há execução simulada na versão web.

## Guards locais

- preflight duplicado em TypeScript e Java;
- consentimento obrigatório também verificado no plugin;
- nenhum receiver de boot, serviço oculto ou início automático;
- uma cadeia por vez e uma tentativa consumida por boot;
- tela mantida ativa durante a operação;
- nenhum download de payload em runtime;
- hashes, transformação vermagic-only e commit upstream verificados na CI;
- seleção nativa sem fallback aproximado de Android;
- alvos vendor ausentes, menores ou divergentes do inventário HZH4 são rejeitados antes do patch;
- readback incompleto do KO após cinco rodadas impede o carregamento do módulo;
- tráfego de propriedades bloqueado até o checkpoint nativo exato e liberado uma única vez;
- espera de 500 ms somente com o trampolim desarmado; ativação e disparo permanecem separados por checkpoints;
- shellcode original restaurável mesmo quando uma falha ocorre antes da ativação do trampolim;
- somente marcadores realmente emitidos nesta cadeia; `dfr1` interrompe a espera após registrar a rodada completa;
- comandos longos não são truncados pelo socket de 96 bytes quando não há poll autoritativo;
- sem terminal root arbitrário exposto na UI.

## Efeitos e riscos

- a tentativa HZH4 pode falhar por símbolos, ABI, CFI, RKP, DEFEX ou SELinux;
- patches em page-cache e módulos podem provocar panic/reboot e perda de dados;
- o engine pode encerrar processos em background para reduzir pressão de memória;
- SELinux pode permanecer permissivo até o reboot;
- configurações de zram/writeback podem ser alteradas pela cadeia upstream;
- KernelSU, daemon e root devem deixar de existir no reboot;
- arquivos de suporte em `/data/adb/ksu` e configurações do gerenciador podem permanecer;
- não há garantia de Knox, Play Integrity, Zygisk ou recuperação automática.

## Proveniência

- `third_party/dfroot-s21`: fonte upstream fixado por submodule;
- `android/app/src/main/jni`: árvore JNI local, com seleção Android 16 exata;
- `android/app/src/main/java/df/root`: integração Java adaptada;
- `android/app/src/main/assets`: artefatos upstream e `kko` HZH4 derivado;
- `scripts/build_hzh4_port.py`: derivação reproduzível e verificação estrutural;
- `scripts/verify_s21_engine.py`: commit, SHA-256, integridade e política de autoboot;
- `NOTICE` e `LICENSE`: créditos e GPL-2.0.

O `deploy.sh` deriva o diretório privado de `$0`, evitando o pacote `df.root` hardcoded. O runner usa o pacote real do app e `RootSession.foreground`.

## Outros firmwares

Não basta alterar strings do preflight ou `vermagic`. Cada novo alvo exige revisão dos artefatos, imports, ABI, DEFEX/RKP/CFI e validação física. O caso HZH4 continua classificado como experimento até essa evidência existir.
