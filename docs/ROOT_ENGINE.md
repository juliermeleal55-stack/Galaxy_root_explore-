# Root Engine — S21 FE GYI3

## Estado

A versão 0.3.0 integra um executor **experimental** derivado de `kurtulusakyuz/dfroot-s21`, commit `5770730529430497d964dba91591df279e994c81`. A evidência para SM-G990E vem de relato comunitário em <https://github.com/kurtulusakyuz/IonStack_S21/issues/3>. O projeto não executou validação física própria.

O Root My Galaxy/GhostLock não é o executor desta versão. Em pesquisa para o Exynos 2100/o1s, a rota GhostLock foi documentada como DoS sem caminho útil de escrita; isso não deve ser convertido em tentativa automática no r9s.

## Alvo imutável

O plugin nativo aceita somente:

```text
Build.MODEL                  SM-G990E
Build.DEVICE                 r9s
Build.VERSION.INCREMENTAL    G990EXXSIGYI3
uname -r                     5.4.242-30976065-abG990EXXSIGYI3
Build.VERSION.RELEASE        15
SDK                          35
ABI principal                arm64-v8a
KernelSU manager             me.weishu.kernelsu / versionCode 32601
```

Qualquer campo divergente impede `RootEngine.start`. O JavaScript não pode substituir esses valores. HZH4/Android 16 não possui módulo nesta distribuição e permanece bloqueado.

## Sequência

1. Consentimento explícito e app em primeiro plano.
2. Nova avaliação nativa do alvo e do gerenciador.
3. Verificação de tentativa anterior no mesmo boot.
4. DirtyFrag/page-cache e patches temporários da cadeia upstream.
5. Espera dos marcadores de módulo e daemon; exit code isolado não basta.
6. Probe do daemon e confirmação do marcador `uid=0`.
7. Comando `id` registrado no log.
8. Novo guard de foreground e carregamento do KernelSU.
9. Verificação de `kernelsu` em `/proc/modules`.
10. Montagens e serviços do port; encerramento da janela e restauração nativa.

A UI só apresenta “Root ativo” quando daemon/root e KernelSU estão presentes. Não há execução simulada na versão web.

## Guards locais

- preflight duplicado em TypeScript e Java;
- consentimento obrigatório também verificado no plugin;
- nenhum receiver de boot, serviço oculto ou início automático;
- uma cadeia por vez e uma tentativa consumida por boot;
- tela mantida ativa durante a operação;
- nenhum download de payload em runtime;
- hashes de assets e commit upstream verificados na CI;
- comandos longos não são truncados pelo socket de 96 bytes: somente comandos com poll de conteúdo autoritativo podem omitir o sufixo de output;
- sem terminal root arbitrário exposto na UI.

## Efeitos que o usuário precisa conhecer

- patches em page-cache e módulos podem provocar panic/reboot;
- o engine pode encerrar processos em background para reduzir pressão de memória;
- SELinux pode permanecer permissivo até o reboot;
- configurações de zram/writeback podem ser alteradas pela cadeia upstream;
- KernelSU, daemon e root deixam de existir no reboot;
- arquivos de suporte em `/data/adb/ksu` e configurações do gerenciador podem permanecer;
- não há garantia de Knox, Play Integrity, Zygisk ou recuperação automática.

## Proveniência

- `third_party/dfroot-s21`: código correspondente upstream em submodule;
- `android/app/src/main/java/df/root`: integração Java adaptada;
- `android/app/src/main/assets`: artefatos copiados do snapshot, exceto a adaptação revisada de `deploy.sh`;
- `scripts/verify_s21_engine.py`: commit, SHA-256 e política de autoboot;
- `NOTICE` e `LICENSE`: créditos e GPL-2.0.

O `deploy.sh` deriva o diretório privado de `$0`, evitando o pacote `df.root` hardcoded. O runner usa o pacote real do app e `RootSession.foreground`.

## Para habilitar outro firmware

Não basta alterar strings do preflight. É necessário um port completo, artefatos construídos para o kernel, fonte correspondente, revisão de DEFEX/RKP/CFI, plano de recuperação e evidência no hardware. Até isso existir, o novo alvo deve permanecer fora do executor.
