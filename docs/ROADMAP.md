# Roadmap — HZH4 V12

## Implementado na `0.3.12-hzh4.5`

- [x] alvo único SM-G990E/r9s, Android 16/API 36, patch 2026-08-05 e HZH4 exato;
- [x] preflight Java/nativo, backup, readback e trigger único em foreground;
- [x] staging `libbase::StringPrintf` de 1.168 bytes, sem alterar hook/staging/offsets;
- [x] script posicionado antes do trigger e worker que cria `dfEX` e sai de `libbase` por `execve`;
- [x] FIFO `/dev/dfFC`, readiness antes de `dfm0` e primeira identidade UID 0 já pelo canal externo;
- [x] ausência de socket, launch em background, peer credentials, SIGSTOP e SIGKILL no caminho ativo;
- [x] tráfego interrompido com `join()` e gate nativo `df`/`dfEX`/`dfm0` que bloqueia restauração sem prova externa;
- [x] gates `/dev/dfWB`, SELinux `0` e swappiness `0`, com KernelSU bloqueado sem apagar UID 0 quando falharem;
- [x] restauração antes do KernelSU e nova identidade UID 0 após cleanup rc 0;
- [x] estados separados `root-only`, `cleanup-only` e root + KernelSU;
- [x] `kko` HZH4, Manager 32601 e provas 32601/UAPI 2/LKM mantidos por hash e readback.

## Validação local desta revisão

- [x] 29 testes web e build TypeScript/Vite;
- [x] 12 testes Python e derivações `df_self`/`kko` por hash;
- [x] verificador estrutural, `sh -n` dos scripts e `git diff --check`;
- [x] CI `40917000177` verde: sincronização Capacitor, montagem AArch64/JNI, testes Android e `assembleDebug`;
- [x] pré-release `v0.3.12-hzh4.5` publicada no commit `91959c65e6542206e14933495b2e7352bc0f4006`, com APK de 8.498.200 bytes e `SHA256SUMS.txt`, somente após os gates verdes.

Esses resultados não são evidência física de root, cleanup ou KernelSU na `hzh4.5`. O SHA-256 do APK está no arquivo `SHA256SUMS.txt` da própria release.

## Histórico físico que não deve ser repetido

- **V11:** reboot após `native_dfself_broker_trigger`, sem root;
- **`hzh4.2`:** UID 0 real, reboot em `native_cleanup`;
- **`hzh4.3`:** UID 0 e trampoline verificado, reboot antes de `native_restore_quiesced`;
- **`hzh4.4`:** CI `40910497226` verde e APK publicado, mas journal físico `state=running`, `phase=java_root_confirmed`; UID 0/`dfROOTED` novo e reboot antes de `java_root_channel_ready`, sem exercitar FIFO externo, cleanup ou KernelSU.

## Validação física pendente na `hzh4.5`

- [ ] `dfEX`, exec direto, FIFO/readiness e primeira identidade UID 0 pelo canal externo;
- [ ] gate de serviço externo e evidências `dfWB`/SELinux/swappiness;
- [ ] trampoline/estágio restaurados, cleanup rc 0 e nova identidade UID 0 sem reboot;
- [ ] `DFKSU_RC=0`, `version: 32601`, `uapi_version: 2`, `lkm: true` e identidade posterior à carga;
- [ ] Manager, mounts/services, recuperação após reboot e inventário de arquivos remanescentes.

Até esses itens existirem, a V12 permanece **experimental-derived**. Falha de cleanup depois de UID 0 é `root-only`; falha de KernelSU depois de cleanup confirmado é `cleanup-only`. Nenhuma das duas apaga a prova de root nem vira sucesso completo.
