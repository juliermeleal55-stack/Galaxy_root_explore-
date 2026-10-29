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
- **V12 `hzh4.5`:** o worker cria `dfEX` e faz `execve` direto para `/system/bin/sh` antes do primeiro FIFO. Não há socket, `setsid`, SIGSTOP/SIGKILL ou restauração sob loop residente. O gate nativo bloqueia `df`/`dfEX`/`dfm0` sem prova externa; `dfWB`, SELinux `0` e swappiness `0` são exigidos antes do cleanup. Ainda sem validação física.
- **KernelSU:** continua condicionado a cleanup rc 0, nova identidade UID 0, `DFKSU_RC=0`, `version: 32601`, `uapi_version: 2`, `lkm: true` e identidade após a carga; nenhuma dessas provas de KernelSU ocorreu nos testes anteriores.

A análise da V11 confirmou uma colisão de staging em `libc++.so`, mas não estabeleceu essa colisão como única causa do reboot. Nas V12, o UID 0 é evidência concluída. O bootreason `reboot`, o crash buffer vazio e o último checkpoint não identificam a causa. A `hzh4.4` não chegou a exercitar seu mecanismo de parada; portanto seu reboot também não valida nem refuta essa hipótese. A `hzh4.5` elimina por construção a residência do worker no estágio, sem apresentar isso como correção fisicamente comprovada.

## Critérios de uma tentativa válida

1. Backup, recuperação e ADB disponíveis; APK e Manager 32601 instalados.
2. Preflight exato, app em foreground e uma única ação explícita.
3. Preservar o log privado completo, inclusive em caso de reboot.
4. Root somente com round trip e `id -u` exatamente `0`.
5. KernelSU somente com `DFKSU_RC=0`, `version: 32601`, `uapi_version: 2`, `lkm: true` e segundo UID 0.
6. Se o cleanup falhar depois de UID 0, registrar **root-only**; se o cleanup for confirmado e o KernelSU falhar, registrar **cleanup-only**. Não repetir no mesmo boot.

## Checklist pendente

- [x] daemon e identidade UID 0 — comprovados nas builds anteriores;
- [ ] `dfEX`, exec direto, FIFO/readiness e primeira identidade pelo canal externo na `hzh4.5`;
- [ ] gate nativo de serviço externo, evidências `dfWB`/SELinux/swappiness e cleanup rc 0;
- [ ] nova identidade UID 0 após cleanup, antes do KernelSU;
- [ ] investigação de qualquer reboot restante, sem atribuir causa apenas ao último checkpoint;
- [ ] `insmod`, mounts/services e `debug info` HZH4;
- [ ] identidade UID 0 posterior à carga, Manager e permissões;
- [ ] remoção de root/LKM no reboot e inventário de arquivos remanescentes em `/data/adb`.

Não compartilhe IMEI, serial, contas, localização ou identificadores de rede nos logs.
