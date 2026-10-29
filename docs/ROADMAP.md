# Roadmap — HZH4 V12

## Implementado na `0.3.12-hzh4.8`

- [x] alvo único SM-G990E/r9s, Android 16/API 36, patch 2026-08-05 e HZH4 exato;
- [x] preflight, backups/readbacks, derivações por hash e trigger único em foreground preservados;
- [x] daemon e assets KernelSU preparados antes do trigger, sem staging privado durante o núcleo;
- [x] UID 0 real pelo FIFO externo, seguido de SELinux `0`, swappiness `0` e `/dev/dfWB`; `dmesg` fica fora da janela;
- [x] gate `native_post_root_busy`: timeout durante gates/deploy/`insmod` mantém `libbase` intacta e falha fechado;
- [x] núcleo KernelSU separado: deploy, `insmod`, freshness, UID 0 e 32601/UAPI 2/LKM, sem mounts/services;
- [x] cleanup obrigatório após a etapa do núcleo, com readbacks e segundo UID 0;
- [x] repetição dos gates de ambiente após núcleo+cleanup antes de mounts/services;
- [x] finalização com `DFKSU_RC=0`, 32601/UAPI 2/LKM e UID 0 final; diagnóstico `dfs:` somente depois;
- [x] estados `root-only`, `cleanup-only`, `ksu-no-cleanup`, `ksu-core-only` e `complete` separados;
- [x] sucesso completo exige root, cleanup e KernelSU final; núcleo parcial não vira sucesso.

## Validação e publicação da `hzh4.8`

- [x] 29 testes web, 12 testes Python, TypeScript/Vite, derivações por hash, verificador estrutural, `sh -n`, `git diff --check` e `npx cap sync android`;
- [x] CI `40932466638` verde: montagem AArch64/JNI, testes Android e `assembleDebug`;
- [x] pré-release `v0.3.12-hzh4.8` publicada no commit `6613bfe0ee28771c1c459ddaf4a20bb43219f0f3`, com APK de 8.501.148 bytes e `SHA256SUMS.txt`, somente após os gates verdes.

Esses resultados comprovam build/testes e a ordem estática, não estabilidade física, cleanup ou KernelSU. A tentativa no aparelho continua pendente.

## Validação e publicação da `hzh4.7`

- [x] 29 testes web, 12 testes Python, build TypeScript/Vite, derivações por hash, verificador estrutural, `sh -n` e `git diff --check`;
- [x] `npx cap sync android` local e na CI;
- [x] CI `40926790005` verde: montagem AArch64/JNI, testes Android, `assembleDebug` e publicação;
- [x] pré-release `v0.3.12-hzh4.7` publicada no commit `4bfe6ada7d510b3a4690d5d7e3caf237ba0ab13d`, com APK de 8.499.176 bytes e `SHA256SUMS.txt`, somente após os gates verdes.

Esses resultados comprovaram build/testes e a ordem estática, não estabilidade física. O teste posterior da `hzh4.7` comprovou UID 0 e `native_restore_trampoline_verified`, mas o aparelho reiniciou antes de `native_restore_quiesced`, sem cleanup completo ou KernelSU. A release foi marcada **não repetir**.

## Validação e publicação da `hzh4.6`

- [x] 29 testes web, 12 testes Python e build TypeScript/Vite;
- [x] derivações `df_self`/`kko` por hash, verificador estrutural e `sh -n`;
- [x] `npx cap sync android` e `git diff --check`;
- [x] CI `40920879872` verde: montagem AArch64/JNI, testes Android e `assembleDebug`;
- [x] pré-release `v0.3.12-hzh4.6` publicada no commit `5202ac2a7326772fbdc1cdfe6201ce4eb2c9a7e5`, com APK de 8.498.796 bytes e `SHA256SUMS.txt`, somente após os gates verdes.

Esses resultados não são evidência física de que o reboot foi corrigido, nem de cleanup ou KernelSU. O SHA-256 do APK está no arquivo `SHA256SUMS.txt` da própria release.

## Validação e publicação histórica da `hzh4.5`

- [x] 29 testes web e build TypeScript/Vite;
- [x] 12 testes Python e derivações `df_self`/`kko` por hash;
- [x] verificador estrutural, `sh -n` dos scripts e `git diff --check`;
- [x] CI `40917000177` verde: sincronização Capacitor, montagem AArch64/JNI, testes Android e `assembleDebug`;
- [x] pré-release `v0.3.12-hzh4.5` publicada no commit `91959c65e6542206e14933495b2e7352bc0f4006`, com APK de 8.498.200 bytes e `SHA256SUMS.txt`, somente após os gates verdes.

Esses resultados comprovam somente build/testes. A tentativa física posterior comprovou root temporário na `hzh4.5`, mas não cleanup ou KernelSU; o SHA-256 do APK está no arquivo `SHA256SUMS.txt` da própria release. A build foi marcada **não repetir**.

## Histórico físico que não deve ser repetido

- **V11:** reboot após `native_dfself_broker_trigger`, sem root;
- **`hzh4.2`:** UID 0 real, reboot em `native_cleanup`;
- **`hzh4.3`:** UID 0 e trampoline verificado, reboot antes de `native_restore_quiesced`;
- **`hzh4.4`:** UID 0/`dfROOTED` novo e reboot antes de `java_root_channel_ready`, sem exercitar FIFO externo, cleanup ou KernelSU;
- **`hzh4.5`:** exec direto, FIFO/readiness, UID 0 e `java_root_service_external` comprovados; vendor 2/653 bad na rodada 0, reboot após o gate `dfWB` sem retorno conclusivo, cleanup ou KernelSU. Não repetir.
- **`hzh4.6`:** readbacks limpos, FIFO/UID 0 e `dfs:` comprovados; tela azul com último checkpoint `java_dfself_selinux`, sem cleanup ou KernelSU. Reset manual `MP/PINRESET` às 14:32:54, não um novo KP; não repetir.
- **`hzh4.7`:** UID 0 e `native_restore_trampoline_verified`; reboot antes de `native_restore_quiesced`, sem segundo UID 0, cleanup completo ou KernelSU; não repetir.

## Validação física pendente na `hzh4.8`

- [ ] gates após o primeiro UID 0 e núcleo KernelSU com freshness, 32601/UAPI 2/LKM e UID 0;
- [ ] ausência de restauração durante gates/deploy/`insmod`, inclusive sob timeout;
- [ ] cleanup rc 0, readbacks e segundo UID 0 sem travamento;
- [ ] repetição dos gates após núcleo+cleanup;
- [ ] mounts/services, `DFKSU_RC=0`, provas finais e diagnóstico `dfs:`;
- [ ] Manager, recuperação após reboot e inventário de arquivos remanescentes.

Até esses itens existirem, a V12 permanece **experimental-derived**. `ksu-no-cleanup` e `ksu-core-only` são estados parciais; nenhum vira sucesso completo.
