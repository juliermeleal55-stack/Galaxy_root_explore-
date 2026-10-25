# Root Engine — S21 FE HZH4 experimental

## Estado

A versão 0.3.9 contém uma tentativa **experimental de root parcial temporário**, ainda sem sucesso físico validado, para SM-G990E/HZH4. Ela deriva de `kurtulusakyuz/dfroot-s21`, commit `5770730529430497d964dba91591df279e994c81`.

A V8 também falhou fisicamente: chegou a `native_partial_trigger` e `native_hook_fired`, mas o aparelho reiniciou sem `dfm0` ou `dfROOTED`. Isso prova execução do hook, não daemon nem root, e mostra que remover o grandchild/`df_self` não bastou. A V9 substitui o clone completo e o servidor inline — o intervalo ainda comum às duas versões — por `CLONE_VM|CLONE_VFORK` e `execve` imediato do `sud` empacotado. **É uma hipótese de correção ainda não testada no aparelho, não uma garantia de que o reboot foi resolvido.**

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

O KernelSU Manager não é mais um requisito do botão porque esta rota não carrega KernelSU. Shizuku também é opcional.

## Sequência

1. Clique do usuário, que registra o consentimento, e app em primeiro plano.
2. Nova avaliação nativa do alvo exato e verificação de tentativa anterior no mesmo boot.
3. Seleção nativa exata de Android 16/5.4, sem fallback de Android.
4. DirtyFrag/page-cache e patches temporários, com alvo FLAC confirmado pelo inventário HZH4 e probe nativo do último bloco antes da escrita.
5. Shellcode `libc++` preparado e verificado com o trampolim ainda desarmado; contagem stray registrada.
6. Espera da page-cache em `native_settle_pages`; qualquer marcador `/dev/df*` encontrado ao final dessa janela provoca abort.
7. `native_arm_hook` instala o trampolim e `native_hook_armed` confirma o readback, sem sleep antes do disparo.
8. Somente em `native_sud_exec_trigger`, o gate único inicia o tráfego de propriedades e o disparo explícito. Antes dele, `g_window_close` é consultado para abortar uma perda de foreground.
9. O filho executa um único `clone(CLONE_VM|CLONE_VFORK|SIGCHLD)`, cria `dfX0` e chama `execve` no caminho real do `sud` staged. Não há grandchild, `insmod` ou servidor inline. O pai de `init` retorna quando o `execve`/`exit` o libera.
10. Se `execve` falhar, o retorno negativo é gravado em `dfws` antes de `dfE1`. Se o programa começar, seu próprio `dfm0` aparece antes do `bind`; nenhum desses marcadores, isoladamente, prova root.
11. O Java espera `/dev/.sud` e envia `id >/dev/dfOUT 2>&1 && [ "$(id -u)" = 0 ] && echo R>/dev/dfROOTED;echo D>/dev/dfD`. Exige conclusão e `dfROOTED`, preservando a saída real de `id`; não usa mais o probe vazio incompatível com o `sud` standalone.
12. Se o pacote `moe.shizuku.privileged.api` estiver instalado, executa o `start.sh` oficial somente depois da identidade uid=0. O retorno do script não confirma serviço ativo.
13. A rota termina como **root parcial**, sem chamar `loadKsu`, e fecha a janela para a restauração nativa.

Cada mensagem é anexada ao log privado e liberada imediatamente, com `fsync` periódico e obrigatório nos checkpoints. A última fase usa um pequeno snapshot com boot ID, regravado no mesmo inode e sincronizado para não ficar atrás do log após um panic. Após um reboot, `getSavedLog` restaura o conteúdo na mesma caixa e o status informa a fase interrompida. O diário não executa comandos, não inicia em background e não envia telemetria.

A UI apresenta “ROOT PARCIAL ATIVO” somente depois da identidade e com `dfm0` + `dfROOTED`. Ela não apresenta esse estado como root completo ou KernelSU. Não há execução simulada na versão web.

## Integração Shizuku

- visibilidade do pacote declarada no manifesto para Android 11+;
- detecção de `moe.shizuku.privileged.api`, sem bundling ou download em runtime;
- comando oficial `sh /sdcard/Android/data/moe.shizuku.privileged.api/start.sh`, com 93 bytes incluindo redirecionamento/marcador, dentro do orçamento conservador de 96 bytes;
- execução somente depois do comando `id` e de `dfROOTED`;
- saída, marcador de conclusão e timeout preservados no log; `dfws=none` é esperado no `sud` standalone e não é um status de shell;
- nenhuma inferência de serviço ativo a partir da instalação do pacote ou do simples retorno do script.

## Guards locais

- preflight duplicado em TypeScript e Java;
- consentimento obrigatório também verificado no plugin;
- nenhum receiver de boot, serviço oculto ou início automático;
- uma cadeia por vez e uma tentativa consumida por boot;
- tela mantida ativa durante a operação;
- nenhum download de payload em runtime;
- hashes, transformação vermagic-only e commit upstream verificados na CI;
- alvo vendor divergente ou readback incompleto rejeitado antes do disparo;
- tráfego de propriedades bloqueado até `native_sud_exec_trigger` e liberado uma única vez;
- espera de 500 ms somente com o trampolim desarmado;
- shellcode original restaurável inclusive em falha pré-arm; abortos nativos antes de patch/arm/disparo e durante os polls;
- caminho do `sud` validado, buffer de 64 bytes reutilizado somente após `patch_ko` e estágio de 1328 bytes imposto pelo assembler;
- verificador exige um único vfork/exec, rejeita o servidor inline e qualquer espera por `dfr0` ou chamada de `loadKsu` na rota ativa;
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

- reboot novamente sem `dfX0`: a falha permanece antes do filho alcançar o `execve`; não atribuir ao `df_self`, que continua fora da rota;
- `dfE1`: o `execve` retornou; preservar o valor decimal negativo de `dfws` no log;
- `dfX0` sem `dfE1` e sem `dfm0`: o filho chegou ao `execve`, mas o início do `sud` não foi confirmado; investigar dynamic linker, SELinux e morte do processo, sem inferir root;
- `dfm0` sem `/dev/.sud`: o programa começou, mas o socket não ficou pronto; `dfBT` delimita timeout de `bind` e `dfLI` falha de `listen`; investigar credenciais e SELinux;
- socket sem conclusão/`dfROOTED`: o shell não provou uid=0; root parcial deve permanecer negado;
- `start.sh` concluído: somente o comando foi concluído; o usuário ainda deve verificar o serviço no app Shizuku.

## Proveniência

- `third_party/dfroot-s21`: fonte upstream fixado por submodule;
- `android/app/src/main/jni`: árvore JNI local, seleção Android 16 exata e payload vfork/exec revisado;
- `android/app/src/main/java/df/root`: integração Java adaptada;
- `android/app/src/main/assets`: artefatos upstream e `kko` HZH4 derivado, embora KernelSU não seja implantado pela V9;
- `scripts/build_hzh4_port.py`: derivação reproduzível e verificação estrutural;
- `scripts/verify_s21_engine.py`: commit, SHA-256, rota parcial e política de autoboot;
- `NOTICE` e `LICENSE`: créditos e GPL-2.0.

## Outros firmwares

Não basta alterar strings do preflight ou `vermagic`. Cada novo alvo exige revisão dos artefatos, imports, ABI, DEFEX/RKP/CFI e validação física. O caso HZH4 continua classificado como experimento até essa evidência existir.
