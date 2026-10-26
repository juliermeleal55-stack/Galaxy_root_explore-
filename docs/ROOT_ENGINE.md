# Root Engine — S21 FE HZH4 experimental

## Estado

A versão 0.3.10 contém uma tentativa **experimental de root parcial temporário**, ainda sem sucesso físico validado, para SM-G990E/HZH4. Ela deriva de `kurtulusakyuz/dfroot-s21`, commit `5770730529430497d964dba91591df279e994c81`.

A V8 falhou com reboot depois de `native_hook_fired`. Na V9, a captura fornecida termina em `native_sud_exec_trigger`, sem `dfH`, `dfX0`, `dfE1` ou `dfm0`; não houve demonstração de root e a imagem, sozinha, não comprova o resultado físico posterior. A V10 recupera o full clone da V8 e mantém o `execve` do `sud`, sem Shizuku/KernelSU, adicionando `dfP0` na entrada e `dfC1` para falha do clone. **É um fallback controlado ainda não testado no aparelho.**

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
```

Qualquer campo divergente impede `RootEngine.start`. O JavaScript não pode substituir esses valores. O release é lido sem root por `os.version`, com fallback para `/proc/sys/kernel/osrelease` e `/system/bin/uname -r`; vazio continua bloqueado. GYI3/Android 15, outros kernels e outros modelos permanecem bloqueados.

KernelSU Manager e Shizuku não são requisitos nem etapas da rota V10.

## Sequência

1. Clique do usuário, que registra o consentimento, e app em primeiro plano.
2. Nova avaliação nativa do alvo exato e verificação de tentativa anterior no mesmo boot.
3. Seleção nativa exata de Android 16/5.4, sem fallback de Android.
4. DirtyFrag/page-cache e patches temporários, com alvo FLAC confirmado pelo inventário HZH4 e probe nativo do último bloco antes da escrita.
5. Shellcode `libc++` preparado e verificado com o trampolim ainda desarmado; contagem stray registrada.
6. Espera da page-cache em `native_settle_pages`; qualquer marcador `/dev/df*` encontrado ao final dessa janela provoca abort.
7. `native_arm_hook` instala o trampolim e `native_hook_armed` confirma o readback, sem sleep antes do disparo.
8. Somente em `native_fullclone_exec_trigger`, o gate único inicia o tráfego de propriedades e o disparo explícito. Antes dele, `g_window_close` é consultado para abortar uma perda de foreground.
9. O payload cria `dfP0` antes do gate uid/tid e do mutex. Depois de `dfH`, executa um único full clone com `CLONE_CHILD_SETTID|CLONE_CHILD_CLEARTID|SIGCHLD`; o pai retorna e o filho cria `dfX0` antes do `execve` do `sud`.
10. Se todas as tentativas de clone falharem, o frame de `ctid` é restaurado e `dfC1` é publicado. Se `execve` retornar, o erro negativo vai para `dfws` antes de `dfE1`.
11. O `sud` cria `dfm0` antes do `bind`. O Java espera `/dev/.sud`, reconhece `dfBT`/`dfLI` e envia `id >/dev/dfOUT 2>&1 && [ "$(id -u)" = 0 ] && echo R>/dev/dfROOTED;echo D>/dev/dfD`.
12. Somente conclusão do comando e `dfROOTED` permitem declarar **root parcial**. A V10 então conclui sem chamar Shizuku, `loadKsu` ou qualquer integração, e fecha a janela para a restauração nativa.

Cada mensagem é anexada ao log privado e liberada imediatamente, com `fsync` periódico e obrigatório nos checkpoints. A última fase usa um pequeno snapshot com boot ID, regravado no mesmo inode e sincronizado para não ficar atrás do log após um panic. Após um reboot, `getSavedLog` restaura o conteúdo na mesma caixa e o status informa a fase interrompida. O diário não executa comandos, não inicia em background e não envia telemetria.

A UI apresenta “ROOT PARCIAL ATIVO” somente depois da identidade e com `dfm0` + `dfROOTED`. Ela não apresenta esse estado como root completo ou KernelSU. Não há execução simulada na versão web.

## Integrações desativadas

A V10 não executa Shizuku nem KernelSU. A detecção legada pode continuar no contrato de status, mas não aparece na tela ativa e não participa da decisão de root. Nenhum `start.sh`, `loadKsu`, módulo ou serviço é chamado depois da identidade.

## Guards locais

- preflight duplicado em TypeScript e Java;
- consentimento obrigatório também verificado no plugin;
- nenhum receiver de boot, serviço oculto ou início automático;
- uma cadeia por vez e uma tentativa consumida por boot;
- tela mantida ativa durante a operação;
- nenhum download de payload em runtime;
- hashes, transformação vermagic-only e commit upstream verificados na CI;
- alvo vendor divergente ou readback incompleto rejeitado antes do disparo;
- tráfego de propriedades bloqueado até `native_fullclone_exec_trigger` e liberado uma única vez;
- espera de 500 ms somente com o trampolim desarmado;
- shellcode original restaurável inclusive em falha pré-arm; abortos nativos antes de patch/arm/disparo e durante os polls;
- caminho do `sud` validado, buffer de 64 bytes reutilizado somente após `patch_ko` e estágio de 1328 bytes imposto pelo assembler;
- verificador exige um único full-clone/exec, rejeita vfork e o servidor inline e qualquer espera por `dfr0` ou chamada de `loadKsu` na rota ativa;
- sem terminal root arbitrário exposto na UI.

## Efeitos e riscos

- a tentativa HZH4 pode falhar por símbolos, ABI, CFI, RKP, DEFEX, SELinux ou page-cache;
- patches e hook podem provocar panic/reboot e perda de dados;
- o engine pode encerrar processos em background para reduzir pressão de memória;
- o `df_self` não é executado nesta rota; portanto, ela não tenta tornar SELinux permissivo, e `execve`, dynamic linker, socket/shell podem continuar bloqueados;
- depois que o `sud` externo nasce, `nativeCloseWindow` ainda não o termina com privilégio; não trate sair do app como cancelamento completo nem como operação em background validada;
- KernelSU não é carregado e seus arquivos/montagens/serviços não são implantados;
- o daemon e o root parcial devem deixar de existir no reboot; os logs privados solicitados permanecem;
- não há garantia de ocultação, Knox, Play Integrity, Zygisk ou recuperação automática.

### Leitura do próximo teste físico

- sem `dfP0`: não há evidência de entrada no payload; investigar trampolim/disparo ou perda do log antes do poll, sem culpar o clone;
- `dfP0` sem `dfH`: o payload entrou, mas não passou pelo gate uid/tid/mutex ou o marcador posterior não foi salvo;
- `dfC1`: o clone completo esgotou as tentativas; não investigar `execve` nesse ramo;
- `dfH` sem `dfX0`/`dfC1`: falha entre hook e entrada do filho, ou marcador não capturado;
- `dfE1`: preservar o `errno` negativo de `dfws`;
- `dfX0` sem `dfm0`: investigar dynamic linker, SELinux e morte do processo;
- `dfm0` sem socket: usar `dfBT`/`dfLI` para delimitar `bind`/`listen`;
- socket sem conclusão/`dfROOTED`: uid=0 não foi provado e root deve permanecer negado.

## Proveniência

- `third_party/dfroot-s21`: fonte upstream fixado por submodule;
- `android/app/src/main/jni`: árvore JNI local, seleção Android 16 exata e payload full-clone/exec revisado;
- `android/app/src/main/java/df/root`: integração Java adaptada;
- `android/app/src/main/assets`: artefatos upstream e `kko` HZH4 derivado, embora KernelSU não seja implantado pela V10;
- `scripts/build_hzh4_port.py`: derivação reproduzível e verificação estrutural;
- `scripts/verify_s21_engine.py`: commit, SHA-256, rota parcial e política de autoboot;
- `NOTICE` e `LICENSE`: créditos e GPL-2.0.

## Outros firmwares

Não basta alterar strings do preflight ou `vermagic`. Cada novo alvo exige revisão dos artefatos, imports, ABI, DEFEX/RKP/CFI e validação física. O caso HZH4 continua classificado como experimento até essa evidência existir.
