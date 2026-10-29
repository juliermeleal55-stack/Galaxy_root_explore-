# Roadmap — HZH4 V12

## Implementado nesta revisão

- [x] alvo único SM-G990E/r9s, Android 16/API 36, patch 2026-08-05 e HZH4 exato;
- [x] preflight Java/nativo, backup, readback e trigger único em foreground;
- [x] staging `libbase::StringPrintf` de 1.168 bytes, separado do caminho V11;
- [x] identidade UID 0 rigorosa e journal recuperável;
- [x] somente o `df_self` HZH4 no executor nativo;
- [x] `kko` HZH4 derivado por vermagic e assets de suporte fixados por hash;
- [x] Manager 32601, carga pós-root e prova 32601/UAPI 2/LKM;
- [x] restauração nativa concluída antes do `insmod` de KernelSU;
- [x] tráfego de propriedades interrompido com `join()`, trampoline/estágio com readback e quiescência desarmada;
- [x] daemon FIFO fora do estágio, nova prova UID 0, SIGSTOP/estado `T` antes da restauração e SIGKILL/ausência do PID após cleanup rc 0;
- [x] PID obtido por peer credentials, sem ampliar o estágio, e gate nativo que mantém `libbase` intacta quando o worker parado não foi confirmado;
- [x] estados separados `root-only`, `cleanup-only` e root + KernelSU;
- [x] guardas `.org` 1160/1168 e gate nativo equivalente, sem mudar offsets.

## Validação automatizada

- CI web, Android e release verdes na run `40786973085` do commit `8779612bec14c2e27fb59e4d9b2227462255eb18`, incluindo testes Android, compilação NDK e `assembleDebug`;
- pré-release `v0.3.12-hzh4.3` publicada com APK debug e `SHA256SUMS.txt`;
- o teste físico da `hzh4.3` comprovou UID 0 e o readback do trampoline, mas reiniciou antes de `native_restore_quiesced`; CI não substitui evidência física nem comprova a correção;
- a `hzh4.4`/`versionCode 19` ainda precisa passar pela compilação NDK/testes Android da CI e por validação física controlada.

## Evidência física concluída

- [x] tentativas controladas nas `hzh4.2`/`hzh4.3`, com logs privados recuperados após reboot;
- [x] daemon/socket e primeiro `id -u = 0` com round trip e `dfROOTED` novo;
- [x] trampoline restaurado e verificado na `hzh4.3`, sem conclusão da quiescência ou do cleanup.

## Validação física ainda pendente

- [ ] validar fisicamente readiness do FIFO, nova identidade, SIGSTOP/`T`, gate nativo e descarte do worker na `hzh4.4`;
- [ ] restauração nativa com rc 0 na `hzh4.4`, antes do KernelSU, e investigação de qualquer reboot restante;
- [ ] `DFKSU_RC=0`, `version: 32601`, `uapi_version: 2`, `lkm: true` e segundo UID 0;
- [ ] comportamento do Manager, mounts/services e recuperação após reboot.

Até esses itens existirem, a V12 permanece **experimental-derived**. Falha de cleanup depois de UID 0 é `root-only`; falha de KernelSU depois de cleanup confirmado é `cleanup-only`. Nenhuma das duas apaga a prova de root nem vira sucesso completo.
