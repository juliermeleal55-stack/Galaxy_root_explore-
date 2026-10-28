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
- [x] estados separados `root-only` e root + KernelSU;
- [x] asserções do assembler compatíveis com símbolos locais, sem mudar offsets.

## Validação ainda pendente

- [ ] CI web e Android verdes nesta revisão;
- [ ] APK debug gerado e hash registrado;
- [ ] tentativa física única no HZH4 exato, com backup e ADB disponíveis;
- [ ] evidência real do daemon e do primeiro `id -u = 0`;
- [ ] evidência de restauração nativa antes do KernelSU;
- [ ] `DFKSU_RC=0`, `version: 32601`, `uapi_version: 2`, `lkm: true` e segundo UID 0;
- [ ] comportamento do Manager, mounts/services e recuperação após reboot.

Até esses itens existirem, a V12 permanece **experimental-derived**. Uma falha de KernelSU depois de UID 0 deve ser registrada como root-only, não como sucesso completo nem como ausência retroativa da prova de root.
