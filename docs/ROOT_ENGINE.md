# Root Engine — S21 FE HZH4 experimental

## Estado

A versão 0.3.11 contém uma tentativa **experimental de root parcial temporário**, ainda sem sucesso físico validado, para SM-G990E/HZH4. Ela deriva de `kurtulusakyuz/dfroot-s21`, commit `5770730529430497d964dba91591df279e994c81`.

A V7 não alcançou `dfWB`/`dfr0`; a V8 reiniciou depois de `native_hook_fired`; a captura da V9 não demonstra root nem o resultado físico posterior; a V10 não foi testada no aparelho. A V11 substitui a saída por `sud` privado do app por **loader Samsung + `df_self` + serviço root inline**. É uma tentativa funcional baseada no caminho r9s documentado, não uma correção comprovada para HZH4.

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

KernelSU Manager e Shizuku não são requisitos nem etapas da rota V11.

## Sequência

1. Clique do usuário, consentimento registrado e app em primeiro plano.
2. Nova avaliação nativa do alvo exato e verificação de tentativa anterior no mesmo boot.
3. Seleção nativa exata de Android 16/5.4, sem fallback de Android.
4. DirtyFrag/page-cache e patches temporários, com alvo FLAC confirmado pelo inventário HZH4 e probe nativo do último bloco antes da escrita.
5. Shellcode `libc++` preparado e verificado com o trampolim ainda desarmado; contagem stray registrada.
6. Espera da page-cache em `native_settle_pages`; qualquer marcador `/dev/df*` encontrado ao final dessa janela provoca abort.
7. `native_arm_hook` instala o trampolim e `native_hook_armed` confirma o readback, sem sleep antes do disparo.
8. Somente em `native_dfself_broker_trigger`, o gate único inicia o tráfego de propriedades e o disparo explícito.
9. O payload cria `dfP0` antes do gate uid/tid/mutex. Depois de `dfH`, executa o full clone com `CLONE_CHILD_SETTID|CLONE_CHILD_CLEARTID|SIGCHLD`; o pai de `init` retorna e o worker tem memória separada.
10. O worker cria um grandchild. `dfG0` antecede a escrita de `u:r:vendor_modprobe:s0` em `/proc/self/attr/exec`; `dfX0` antecede o `execve` do `/vendor/bin/insmod` Samsung sobre o caminho vendor verificado.
11. `df_self` executa sua busca de símbolos e as tentativas de SELinux permissivo/zram. `dfWB` comprova apenas o writeback; `dfr0`/`dfr1` informam o retorno do loader. Em falha de `execve`, `dfws` recebe o `errno` antes de `dfE1`.
12. Somente após retorno zero, o worker cria `/dev/.sud` com `socket`/`bind`/`listen` e publica `dfm0`. Não há `execve` de um daemon `sud` privado.
13. O Java envia `id >/dev/dfOUT 2>&1 && [ \"$(id -u)\" = 0 ] && echo R>/dev/dfROOTED;echo D>/dev/dfD`. Somente sua conclusão e `dfROOTED` permitem declarar **root parcial**. A V11 então conclui sem Shizuku, `loadKsu` ou outra integração e fecha a janela para restauração nativa.

Cada mensagem é anexada ao log privado e liberada imediatamente, com `fsync` periódico e obrigatório nos checkpoints. A última fase usa um snapshot com boot ID, regravado no mesmo inode e sincronizado. Após reboot, `getSavedLog` restaura o conteúdo e o status informa a fase interrompida. O diário não executa comandos nem envia telemetria.

A UI apresenta “ROOT PARCIAL ATIVO” somente depois da identidade e com `dfm0` + `dfROOTED`. Ela não apresenta esse estado como root completo ou KernelSU. Não há execução simulada na versão web.

## Integrações desativadas

A V11 não executa Shizuku nem KernelSU. `df_self` é o pequeno segundo estágio de SELinux/zram, não o módulo KernelSU. A detecção legada pode continuar no contrato de status, mas não aparece na tela ativa e não participa da decisão de root. Nenhum `start.sh`, `loadKsu`, `kko`, montagem ou serviço KernelSU é chamado depois da identidade.

## Guards locais

- preflight duplicado em TypeScript e Java;
- consentimento obrigatório também verificado no plugin;
- nenhum receiver de boot, overlay, serviço oculto ou início automático;
- uma cadeia por vez e uma tentativa consumida por boot;
- tela mantida ativa durante a operação;
- nenhum download de payload em runtime;
- hashes, transformação vermagic-only e commit upstream verificados na CI;
- alvo vendor divergente ou readback incompleto rejeitado antes do disparo;
- tráfego de propriedades bloqueado até `native_dfself_broker_trigger` e liberado uma única vez;
- espera de 500 ms somente com o trampolim desarmado;
- shellcode original restaurável inclusive em falha pré-arm; abortos antes de patch/arm/disparo e durante os polls;
- caminho vendor preservado para o loader; nenhum `sud`/`ksud`/`kko` privado staged pela cadeia ativa;
- estágio de 1328 bytes imposto pelo assembler;
- verificador rejeita `finit_module`, `sud_path`, root por probe vazio e hardcode de diretório privado;
- sem terminal root arbitrário exposto na UI.

## Efeitos e riscos

- a tentativa HZH4 pode falhar por símbolos, ABI, CFI, RKP, DEFEX, SELinux ou page-cache;
- patches, hook, `insmod` e módulo podem provocar panic/reboot e perda de dados;
- o engine pode encerrar processos em background para reduzir pressão de memória;
- `df_self` tenta desativar enforcement, fechar novos writebacks de zram e definir swappiness como zero até o reboot; nenhum resultado é presumido sem marcador/estado real;
- o `insmod` e o shell continuam sujeitos ao comportamento DEFEX/SELinux do HZH4;
- depois que o worker inline nasce, `nativeCloseWindow` restaura o hook mas não o termina com privilégio; sair do app não é cancelamento completo nem operação em background validada;
- KernelSU não é carregado e seus arquivos/montagens/serviços não são implantados;
- o worker e o root parcial devem deixar de existir no reboot; os logs privados solicitados permanecem;
- não há garantia de ocultação, Knox, Play Integrity, Zygisk ou recuperação automática.

### Leitura do próximo teste físico

- sem `dfP0`: não há evidência de entrada no payload; investigar trampolim/disparo ou perda do log antes do poll;
- `dfP0` sem `dfH`: o payload entrou, mas não passou pelo gate uid/tid/mutex ou o marcador posterior não foi salvo;
- `dfC1`: full clone esgotado; `dfC2`: clone do grandchild falhou;
- `dfH` sem `dfG0`: falha entre hook e grandchild, ou marcador não capturado;
- `dfG0` sem `dfX0`: região da transição SELinux/argumentos do loader;
- `dfE1`: preservar o `errno` negativo de `dfws`;
- `dfX0` sem `dfWB`/`dfr0`: região do `insmod` ou inicialização do módulo, sem culpar offsets automaticamente;
- `dfr1`: loader retornou nonzero; `dfr0` sem `dfm0`: usar `dfSK`/`dfBT`/`dfLI` para delimitar o socket;
- socket sem conclusão/`dfROOTED`: uid=0 não foi provado e root deve permanecer negado.

## Proveniência

- `third_party/dfroot-s21`: fonte upstream fixado por submodule;
- `android/app/src/main/jni`: árvore JNI local, seleção Android 16 exata e payload trusted-loader/inline revisado;
- `android/app/src/main/java/df/root`: integração Java adaptada;
- `android/app/src/main/assets`: artefatos upstream e `kko` HZH4 derivado, embora não sejam staged/carregados pela rota V11;
- `scripts/build_hzh4_port.py`: derivação reproduzível e verificação estrutural;
- `scripts/verify_s21_engine.py`: commit, SHA-256, rota parcial e política de autoboot;
- `NOTICE` e `LICENSE`: créditos e GPL-2.0.

## Outros firmwares

Não basta alterar strings do preflight ou `vermagic`. Cada novo alvo exige revisão dos artefatos, imports, ABI, DEFEX/RKP/CFI e validação física. O caso HZH4 continua classificado como experimento até essa evidência existir.
