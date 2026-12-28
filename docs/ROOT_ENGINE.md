# Engine HZH4 V12 — 0.3.12-hzh4.7

Documento do executor para **SM-G990E / r9s / G990EXXSOHZH4**, Android **16/API 36**, patch **2026-08-05** e kernel **`5.4.242-32179049-abG990EXXSOHZH4`**. A `hzh4.6` travou em tela azul após UID 0 e exigiu reset manual (`MP/PINRESET`). A `hzh4.7` antecipou a restauração, mas reiniciou antes de `native_restore_quiesced`; a `hzh4.8` chegou a UID 0/SELinux `0` e reiniciou após `java_dfself_swappiness`, sem núcleo KernelSU ou cleanup. **Não repita essas builds.** O estado atual é um rollback da `hzh4.8` para estudar a falha, não uma correção nem uma validação da `hzh4.7`.

## Gates obrigatórios

- modelo `SM-G990E`, dispositivo `r9s` e ABI `arm64-v8a`;
- Android 16, SDK 36 e patch 2026-08-05;
- firmware e release completos, sem prefixo aproximado;
- Manager `me.weishu.kernelsu` versionCode 32601;
- consentimento explícito, foreground e nenhuma tentativa anterior no boot.

O nativo repete as propriedades antes da primeira escrita. O app não contém executor alternativo.

## DirtyFrag e `libbase`

O `df_self` tem SHA-256 `1394aa2cb914e4390fc21ebb76199a5bf60861f6464c52868297a2a294aaf4bd` e vermagic HZH4. O destino vendor é `/vendor/lib64/libstagefright_flacdec.so`, com inventário read-only de 106.120 bytes e payload de 10.448 bytes. Capacidade e readback são obrigatórios.

O hook usa `android::base::StringPrintf` (`_ZN7android4base12StringPrintfEPKcz`) em `0x17e20`, staging em `0x2bb60` e primeira instrução `0xd104c3ff`. O estágio mede 1.168 bytes; guardas estruturais `.org 1160`/`.org 1168` e um gate nativo independente preservam os offsets sem alterar o layout.

A V11 não é reutilizada: ela escrevia 1.328 bytes em uma região inválida da `libc++` e reiniciou após o trigger. Na V12, staging e trampoline são separados, o settling ocorre desarmado e o backup/readback são exigidos.

Na `hzh4.6`, o vendor passa a alimentar o medidor que antes cobria somente os caminhos `patch_checked`. Crash_dump, vendor e libbase precisam ter zero divergências de primeira rodada antes da armação. Uma retry limpa comprova o conteúdo final do alvo, mas não onde uma escrita anterior possa ter chegado; por isso o antigo limite de 150 foi removido.

## Evidência de root e saída do estágio

O app posiciona `hzh4-root-daemon.sh` antes do trigger. Depois que o loader confiável termina, o worker cria `/dev/dfEX` e executa diretamente `/system/bin/sh` com o script. Não existe socket, lançamento em background ou loop de comandos que continue executando o estágio. O daemon cria `/dev/dfFC`, mantém um descriptor FIFO read-write, publica `/dev/dfFR` com `READY=1` e só então cria `/dev/dfm0`.

Cada verificação executa uma linha com `/system/bin/sh -c`, exige completion novo, saída `id -u` exatamente `0` e atualização de `dfROOTED`. `RootSession.rootUidConfirmed` só é definido após esse round trip pelo FIFO externo. Em seguida o tráfego de propriedades é interrompido com `join()` e `nativeMarkRootServiceExternal()` libera somente o gate de saída do estágio.

O gate nativo fica no início do cleanup e observa `df`, `dfEX` e `dfm0`: qualquer worker ou transição sem a prova externa impede a restauração e produz retorno diferente de zero, inclusive em timeout/erro. Na `hzh4.7`, o primeiro UID 0 chama `prepareRootRestoration`, interrompe o tráfego e fecha imediatamente a janela nativa; nenhum `dmesg` ou gate é executado nesse intervalo. A restauração usa `patch_checked`: primeiro o trampoline, depois uma quiescência de 250 ms **com o hook já desarmado** e por fim o estágio original. Após `native_cleanup_complete` e rc 0, o Java repete a identidade UID 0.

Somente depois dessa segunda identidade, `verifyRootEnvironment` captura as últimas 40 linhas de `dmesg | grep -E 'dfs:|denied'` como diagnóstico auxiliar e depois exige o trace focado de `dfs:` (`DfSelfEvidence`). O `df_self` devolve rc=0 nos caminhos de falha, então a linha `dfs: kln @` (com endereço no range de texto do kernel e `delta == kln + 0x3ff0000000`), a ausência de `dfs: kln scan missed both passes` e as três alegações são obrigatórias; as alegações não substituem os gates. SELinux `0`, swappiness `0` e `/dev/dfWB` são então verificados em checkpoints separados e continuam obrigatórios antes do KernelSU; falha preserva as provas anteriores e impede a carga. O verificador estático rejeita comandos `df_self` entre `java_root_confirmed` e `java_native_restored`, impedindo regressão à ordem da hzh4.6.

## Carga e evidência de KernelSU

1. `stageAsset` copia os assets para o armazenamento device-protected do app.
2. Antes de qualquer script, remove `/dev/dfKsu*`; o completion marker e a saída exatamente `0` precisam comprovar que a limpeza concluiu sem erro.
3. `deploy.sh` instala `kko`, `mrun.sh`, `ksudshim.sh`, `su`, `ksud`, `ksudrain`, `ksuev`, `busybox` e o loader em `/data/adb/ksu`, com cópias/permissões fail-closed, `cmp` dos artefatos críticos e um RC novo `DFKSU_DEPLOY_RC=0`.
4. O loader rejeita um LKM pré-existente, copia o `kko` para `/dev/k.ko` e executa:

   ```sh
   /vendor/bin/insmod /dev/k.ko nokprobe=1 allow_shell=1 nopolicy=1 dpolicy_inject=1
   ```

5. Exige sinal preliminar em `/proc/modules`, mounts e services com rc 0 e sem `FAIL`/`WARNING`.
6. Executa `/system_ext/bin/ksud debug info` e exige:

   ```text
   version: 32601
   uapi_version: 2
   lkm: true
   ```

7. Grava `DFKSU_RC=0` somente no final. O Java repete a validação do RC e das três linhas.
8. Uma segunda identidade `id -u = 0` é obrigatória antes de `kernelSuConfirmed=true`.

O `kko` tem SHA-256 `3fdc5c2d9e3e06ea0911d4452e9741d63f9883cb2dd4dbf731e9563b86fec4ae`. Sua derivação muda somente o vermagic HZC2→HZH4. As constantes 32601/UAPI 2 também são verificadas estaticamente no binário, sem que isso represente teste físico.

## Estados e journal

- `root-only`: UID 0 foi confirmado, mas a restauração não foi confirmada;
- `cleanup-only`: UID 0 e restauração foram confirmados, mas pelo menos uma prova de KernelSU falhou;
- `complete`: root, restauração, KernelSU e a segunda identidade passaram por todas as provas;
- `failed`: a cadeia falhou antes de uma prova de UID 0;
- `running` em um `boot_id` diferente: tentativa interrompida, útil para diagnosticar reboot; o log anterior de UID 0 não é apagado nem convertido em sucesso completo.

O log `hzh4-attempt.log` é privado, anexado continuamente e sincronizado nas fases. O estado de sucesso não é restaurado de marcadores depois que o processo morre.

## Verificação automatizada

`npm run verify:engine` exige hashes, assets byte-idênticos, derivação determinística, gates Android 16, executor único, layout do assembly, `execve` direto, FIFO desde a primeira identidade, ordem root→restauração→nova identidade→gates `df_self`→KernelSU, parser estrito, journal `root-only`/`cleanup-only` e ausência de autoboot. A CI também compila o APK e executa os testes Android. Nada disso substitui uma tentativa controlada no aparelho exato.
