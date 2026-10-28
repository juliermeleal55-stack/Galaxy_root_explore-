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
- [x] estados separados `root-only`, `cleanup-only` e root + KernelSU;
- [x] guardas `.org` 1160/1168 e gate nativo equivalente, sem mudar offsets.

## Validação automatizada

- CI web e Android verdes na run `40782655708` do commit `8a487ad`, incluindo testes Android e `assembleDebug`;
- APK debug gerado como artefato da CI. O workflow de release repetirá os testes e gerará `SHA256SUMS.txt` somente quando a publicação explícita for acionada;
- a correção `hzh4.3` da corrida de restauração aguarda sua própria CI.

## Evidência física concluída

- [x] tentativa controlada na `hzh4.2`, com log privado recuperado após reboot;
- [x] daemon/socket e primeiro `id -u = 0` com round trip e `dfROOTED` novo.

## Validação física ainda pendente

- [ ] restauração nativa com rc 0 na `hzh4.3`, antes do KernelSU;
- [ ] `DFKSU_RC=0`, `version: 32601`, `uapi_version: 2`, `lkm: true` e segundo UID 0;
- [ ] comportamento do Manager, mounts/services e recuperação após reboot.

Até esses itens existirem, a V12 permanece **experimental-derived**. Falha de cleanup depois de UID 0 é `root-only`; falha de KernelSU depois de cleanup confirmado é `cleanup-only`. Nenhuma das duas apaga a prova de root nem vira sucesso completo.
