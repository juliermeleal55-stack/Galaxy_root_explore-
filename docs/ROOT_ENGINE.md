# Root Engine — S21 FE HZH4 experimental

## Estado

A versão 0.3.8 contém uma tentativa **experimental de root parcial temporário**, ainda sem sucesso físico validado, para SM-G990E/HZH4. Ela deriva de `kurtulusakyuz/dfroot-s21`, commit `5770730529430497d964dba91591df279e994c81`.

A V7 confirmou fisicamente `native_hook_fired`, mas o aparelho reiniciou sem evidência sobrevivente de `dfWB`, `dfr0`, `dfr1` ou `dfm0`. Isso prova execução do hook, não carregamento de módulo nem root. A V8 faz uma alteração funcional delimitada: o worker desvia diretamente para o servidor uid=0, sem executar o grandchild nem o `insmod` do `df_self`. O clone inicial, os offsets e os módulos não foram alterados. **Não há garantia de que essa ablação corrija o reboot.**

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
8. Somente em `native_partial_trigger`, o gate único inicia o tráfego de propriedades e o disparo explícito. O nome não afirma `insmod`.
9. O worker executa `b start_server`: o grandchild, o `insmod` do `df_self` e os marcadores `dfr0/dfr1` ficam fora da rota ativa. O tamanho do payload permanece 1328 bytes porque uma instrução AArch64 substitui outra.
10. O nativo aguarda `dfm0`; o Java faz o probe de socket sem fork, que só cria `dfROOTED` quando o worker responde com uid=0. Em seguida, tenta `id` sem transformar uma falha dessa consulta em perda da evidência já obtida.
11. Se o pacote `moe.shizuku.privileged.api` estiver instalado, executa o `start.sh` oficial como uid=0. O retorno do script não é apresentado como confirmação de que o serviço Shizuku está ativo.
12. A rota termina como **root parcial**, sem chamar `loadKsu`, e fecha a janela para a restauração nativa.

Cada mensagem é anexada ao log privado e liberada imediatamente, com `fsync` periódico e obrigatório nos checkpoints. A última fase usa um pequeno snapshot com boot ID, regravado no mesmo inode e sincronizado para não ficar atrás do log após um panic. Após um reboot, `getSavedLog` restaura o conteúdo na mesma caixa e o status informa a fase interrompida. O diário não executa comandos, não inicia em background e não envia telemetria.

A UI apresenta “ROOT PARCIAL ATIVO” somente com `dfm0` e `dfROOTED`. Ela não apresenta esse estado como root completo ou KernelSU. Não há execução simulada na versão web.

## Integração Shizuku

- visibilidade do pacote declarada no manifesto para Android 11+;
- detecção de `moe.shizuku.privileged.api`, sem bundling ou download em runtime;
- comando oficial `sh /sdcard/Android/data/moe.shizuku.privileged.api/start.sh`, com 93 bytes incluindo redirecionamento/marcador, dentro do buffer de 96 bytes;
- execução somente depois do probe uid=0;
- saída, `dfws` e timeout preservados no log;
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
- tráfego de propriedades bloqueado até `native_partial_trigger` e liberado uma única vez;
- espera de 500 ms somente com o trampolim desarmado;
- shellcode original restaurável inclusive em falha pré-arm;
- verificador exige o desvio parcial exato e rejeita espera por `dfr0` ou chamada de `loadKsu` na rota ativa;
- sem terminal root arbitrário exposto na UI.

## Efeitos e riscos

- a tentativa HZH4 pode falhar por símbolos, ABI, CFI, RKP, DEFEX, SELinux ou page-cache;
- patches e hook podem provocar panic/reboot e perda de dados;
- o engine pode encerrar processos em background para reduzir pressão de memória;
- o `df_self` não é executado nesta rota; portanto, ela não tenta tornar SELinux permissivo, e socket/shell podem continuar bloqueados;
- KernelSU não é carregado e seus arquivos/montagens/serviços não são implantados;
- o daemon e o root parcial devem deixar de existir no reboot; os logs privados solicitados permanecem;
- não há garantia de ocultação, Knox, Play Integrity, Zygisk ou recuperação automática.

### Leitura do próximo teste físico

- reboot novamente sem `dfm0`: a falha permanece no clone inicial, worker ou preparação do servidor; não se deve atribuí-la ao `df_self` sem outra evidência;
- `dfm0` sem `dfROOTED`: o servidor criou o marcador, mas o probe não confirmou uid=0; investigar aceitação do socket, credenciais e SELinux;
- `dfROOTED` com falha de `id`: root parcial confirmado pelo probe sem fork, mas execução de shell não confirmada;
- `start.sh` concluído: somente o comando foi concluído; o usuário ainda deve verificar o serviço no app Shizuku.

## Proveniência

- `third_party/dfroot-s21`: fonte upstream fixado por submodule;
- `android/app/src/main/jni`: árvore JNI local, seleção Android 16 exata e desvio parcial revisado;
- `android/app/src/main/java/df/root`: integração Java adaptada;
- `android/app/src/main/assets`: artefatos upstream e `kko` HZH4 derivado, embora KernelSU não seja implantado pela V8;
- `scripts/build_hzh4_port.py`: derivação reproduzível e verificação estrutural;
- `scripts/verify_s21_engine.py`: commit, SHA-256, rota parcial e política de autoboot;
- `NOTICE` e `LICENSE`: créditos e GPL-2.0.

## Outros firmwares

Não basta alterar strings do preflight ou `vermagic`. Cada novo alvo exige revisão dos artefatos, imports, ABI, DEFEX/RKP/CFI e validação física. O caso HZH4 continua classificado como experimento até essa evidência existir.
