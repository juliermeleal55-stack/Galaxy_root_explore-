# Engine HZH4 V12 — 0.3.12-hzh4.4

Documento do executor para **SM-G990E / r9s / G990EXXSOHZH4**, Android **16/API 36**, patch **2026-08-05** e kernel **`5.4.242-32179049-abG990EXXSOHZH4`**. A `hzh4.3` comprovou novamente UID 0 e o readback do trampoline, mas o teste físico reiniciou antes de `native_restore_quiesced`; não a repita. A `hzh4.4` adiciona um canal root fora do estágio e o gate de SIGSTOP/SIGKILL do worker, ainda sem validação física e sem estabelecer a causa do reboot anterior.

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

## Evidência de root

O serviço inline cria `/dev/.sud` e `dfm0`, mas esses arquivos são apenas transporte. Cada verificação executa um comando de 89 bytes com `id -u`, exige saída exatamente `0`, completion marker novo e atualização de `dfROOTED`. `RootSession.rootUidConfirmed` só é definido após esse round trip.

Depois da primeira identidade, o app extrai `hzh4-root-daemon.sh`, remove readiness/RC antigos com rc 0, inicia `/system/bin/setsid /system/bin/sh` pelo socket e exige `READY=1` novo antes de usar `/dev/dfFC`. O script mantém um descriptor FIFO read-write, executa uma linha por vez com `/system/bin/sh -c` e grava resultados novos em `/dev/dfOUT`/`/dev/dfD`. O canal repete `id -u = 0`; depois o tráfego de propriedades é interrompido com `join()`, o PID do worker é obtido pela API pública `LocalSocket.getPeerCredentials()` e recebe SIGSTOP e `/proc/<pid>/status` precisa indicar `T`.

`nativeMarkStageWorkerStopped()` é chamado somente após essa prova. O gate nativo fica no início do cleanup: se o worker existir sem parada comprovada, nenhum byte de `libbase` é restaurado e o retorno é diferente de zero, inclusive em timeout/erro. Com o gate aprovado, a restauração usa `patch_checked`: primeiro o trampoline, depois uma quiescência de 250 ms **com o hook já desarmado** e por fim o estágio original. O callback de `native_cleanup` preserva a barreira de tráfego nos caminhos de falha. Somente após `native_cleanup_complete` e rc 0 o Java envia SIGKILL ao worker, exige `/proc/<pid>` ausente e libera o KernelSU. Checkpoints separam readiness, parada, restauração e descarte.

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

`npm run verify:engine` exige hashes, assets byte-idênticos, derivação determinística, gates Android 16, executor único, layout do assembly, ordem root→restauração→KernelSU, parser estrito, journal `root-only`/`cleanup-only` e ausência de autoboot. A CI também compila o APK e executa os testes Android. Nada disso substitui uma tentativa controlada no aparelho exato.
