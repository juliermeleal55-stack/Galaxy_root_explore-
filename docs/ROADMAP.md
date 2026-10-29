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

- a `hzh4.3` teve CI/release verdes, mas o teste físico reiniciou antes de `native_restore_quiesced` e não deve ser repetida;
- a run `40909464753` da `hzh4.4` falhou na montagem porque uma tentativa de publicar PID ampliou o estágio para 1.208 bytes; a release foi pulada e a adição foi removida, sem alterar offsets;
- CI web, Android e release verdes na run `40910497226` do commit `9cad554a65a5caabc765059047bfdb5a73e94d84`, incluindo testes Android, compilação NDK e `assembleDebug` com o estágio original de 1.168 bytes;
- pré-release `v0.3.12-hzh4.4` publicada com APK debug de 8.499.724 bytes e `SHA256SUMS.txt`; CI não substitui a validação física da nova sequência.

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
