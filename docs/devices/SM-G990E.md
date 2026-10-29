# SM-G990E / Galaxy S21 FE Exynos / HZH4

## Identidade do executor V12

| Campo | Valor obrigatório |
| --- | --- |
| Modelo | `SM-G990E` |
| Codinome | `r9s` |
| SoC | Exynos 2100 |
| ABI | `arm64-v8a` |
| Android / API | 16 / 36 |
| Patch | `2026-08-05` |
| Firmware | `G990EXXSOHZH4` |
| Kernel | `5.4.242-32179049-abG990EXXSOHZH4` |
| Manager | `me.weishu.kernelsu` versionCode 32601 |

SM-G990B/B2 (`r9q`, Snapdragon), G990U/U1/W, G991B e qualquer outro aparelho não são equivalentes. O app não oferece fallback.

## Estado da evidência

- **V11:** reiniciou após `native_dfself_broker_trigger`, sem daemon ou UID 0 demonstrados. Não repetir.
- **V12 `hzh4.2`:** o log físico comprovou `native_daemon_ready`, round trip concluído, saída `id -u` exatamente `0` e `dfROOTED` novo. O aparelho reiniciou depois de `window closed early`, ao entrar em `native_cleanup`; não houve `java_native_restored` nem início do KernelSU.
- **V12 `hzh4.3`:** o segundo teste físico comprovou novamente UID 0 e chegou a `native_restore_trampoline_verified`, com `0/1 bad`. O aparelho reiniciou durante a quiescência desarmada, antes de `native_restore_quiesced`; não repetir essa build.
- **V12 `hzh4.4`:** a CI `40910497226` passou, mas o teste físico terminou em `state=running`, `phase=java_root_confirmed`. Houve UID 0/`dfROOTED` novo e reboot antes de `java_root_channel_ready`; FIFO externo, parada/descarte, cleanup e KernelSU não foram exercitados. Não repetir.
- **V12 `hzh4.5`:** comprovou `dfEX`, exec direto, FIFO/readiness, UID 0 e `java_root_service_external`. O aparelho reiniciou após o gate `dfWB`, sem retorno conclusivo, SELinux/swappiness, cleanup ou KernelSU. Vendor teve 2/653 divergências na rodada 0 e zero na retry. Não repetir.
- **V12 `hzh4.6`:** comprovou readbacks limpos, exec direto, FIFO/readiness, UID 0 e mensagens `dfs:`. Travou em tela azul com último checkpoint `java_dfself_selinux`, antes do cleanup; o usuário forçou o reboot e o reset foi registrado como `MP/PINRESET`. Não repetir.
- **V12 `hzh4.7`:** comprovou UID 0 e `native_restore_trampoline_verified`, mas reiniciou antes de `native_restore_quiesced`, sem segundo UID 0, cleanup completo ou KernelSU. Não repetir.
- **V12 `hzh4.8`:** UID 0 → gates → núcleo KernelSU → cleanup → segundo UID 0 → gates repetidos → finalização. O busy gate impede restauração por timeout durante comandos ativos. Ainda sem validação física.
- **KernelSU:** núcleo e finalização têm evidências independentes; sucesso completo continua condicionado a cleanup, `DFKSU_RC=0`, 32601/UAPI 2/LKM e UID 0 final. Nenhuma prova de KernelSU ocorreu nos testes anteriores.

A análise da V11 confirmou uma colisão de staging em `libc++.so`, mas não estabeleceu essa colisão como única causa do reboot. Nas V12, o UID 0 é evidência concluída. O último checkpoint não identifica a causa. Na `hzh4.6`, o journal foi atualizado às 14:32:09 e o reset manual às 14:32:54; não houve um novo KP nesse horário. O KP anterior `Attempted to kill init! exitcode=0x00000600` não deve ser atribuído a essa tentativa. O `lastkmsg` do pacote MP continha somente o bootloader e não forneceu call trace. Zram, KDP/RKP e SELinux continuam sem causalidade comprovada para a tela azul.

## Critérios de uma tentativa válida

1. Backup, recuperação e ADB disponíveis; APK e Manager 32601 instalados.
2. Preflight exato, app em foreground e uma única ação explícita.
3. Preservar o log privado completo, inclusive em caso de reboot.
4. Root somente com round trip e `id -u` exatamente `0`.
5. Núcleo somente com freshness, `DFKSU_CORE_RC=0`, 32601/UAPI 2/LKM e UID 0; sucesso completo somente após cleanup, gates repetidos, `DFKSU_RC=0` e provas finais.
6. Preservar `root-only`, `cleanup-only`, `ksu-no-cleanup` e `ksu-core-only` como estados parciais. Não repetir no mesmo boot.

## Checklist pendente

- [x] daemon, exec direto, FIFO/readiness e identidade UID 0 pelo canal externo — comprovados na `hzh4.5`;
- [x] gate nativo de serviço externo — `java_root_service_external` persistido nas `hzh4.5`/`hzh4.6`;
- [x] gate estrito de divergências e diagnóstico `dfs:` — readbacks limpos e mensagens recuperadas na `hzh4.6`;
- [ ] núcleo da `hzh4.8` antes do cleanup, com freshness e provas exatas;
- [ ] busy gate sob timeout/erro, sem restaurar durante comandos ativos;
- [ ] cleanup rc 0, segundo UID 0 e gates repetidos;
- [ ] investigação de qualquer reboot restante, sem atribuir causa apenas ao último checkpoint;
- [ ] `insmod`, mounts/services e `debug info` HZH4;
- [ ] identidade UID 0 final, Manager e permissões;
- [ ] remoção de root/LKM no reboot e inventário de arquivos remanescentes em `/data/adb`.

Não compartilhe IMEI, serial, contas, localização ou identificadores de rede nos logs.
