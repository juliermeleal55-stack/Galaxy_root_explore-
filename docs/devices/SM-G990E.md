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
- **V12 `0.3.16-hzh4.12`:** mesma cadeia da `hzh4.7` (reprovada); corrige a leitura de bateria (broadcast fixo, aviso em vez de bloqueio) e mantém o gravador com `fsync` só do próprio log, os destaques de todo o arquivo de evidência e o motivo do último reboot. Não é correção.
- **V12 `hzh4.11`:** mesma cadeia da `hzh4.7` (reprovada), com leitura de bateria corrigida (broadcast fixo, aviso abaixo de 50% sem carregador), gravador que faz `fsync` só do próprio log e interface mostrando destaques e censo de todo o arquivo de evidência. Não é correção.
- **V12 `hzh4.10`:** mesma cadeia da `hzh4.7` (reprovada), com o gravador corrigido (snapshot único do buffer, sem `sync` no laço), o motivo do último reboot lido do bootloader sem root e wake lock durante a tentativa. Não é correção; abra o app sem tocar no botão para colher o motivo do reboot sem risco.
- **V12 `hzh4.9`:** mesma cadeia da `hzh4.7` (reprovada) com gravador de `/dev/kmsg` para `k9.log`, marcadores de fase e importação de `pstore`/`last_kmsg`. Chegou a UID 0 e reiniciou 6 ms após `java_root_service_external`; o gravador ficou atrás do buffer e não capturou o fim do log. Não repetir.
- **V12 `hzh4.8`:** comprovou readbacks limpos, canal externo, UID 0 e SELinux `0`; reiniciou após `java_dfself_swappiness`, sem `insmod`, núcleo KernelSU, mounts, cleanup ou segundo UID 0. Não repetir. O código foi revertido à `hzh4.7` apenas para estudo.
- **KernelSU:** continua condicionado a cleanup rc 0, nova identidade UID 0, `DFKSU_RC=0`, `version: 32601`, `uapi_version: 2`, `lkm: true` e identidade após a carga; nenhuma dessas provas de KernelSU ocorreu nos testes anteriores.

A análise da V11 confirmou uma colisão de staging em `libc++.so`, mas não estabeleceu essa colisão como única causa do reboot. Nas V12, o UID 0 é evidência concluída. O último checkpoint não identifica a causa. Na `hzh4.6`, o journal foi atualizado às 14:32:09 e o reset manual às 14:32:54; não houve um novo KP nesse horário. O KP anterior `Attempted to kill init! exitcode=0x00000600` não deve ser atribuído a essa tentativa. O `lastkmsg` do pacote MP continha somente o bootloader e não forneceu call trace. Zram, KDP/RKP e SELinux continuam sem causalidade comprovada para a tela azul.

## Critérios de uma tentativa válida

1. Backup, recuperação e ADB disponíveis; APK e Manager 32601 instalados.
2. Preflight exato, app em foreground e uma única ação explícita.
3. Preservar o log privado completo, inclusive em caso de reboot.
4. Root somente com round trip e `id -u` exatamente `0`.
5. KernelSU somente com `DFKSU_RC=0`, `version: 32601`, `uapi_version: 2`, `lkm: true` e segundo UID 0.
6. Se o cleanup falhar depois de UID 0, registrar **root-only**; se o cleanup for confirmado e o KernelSU falhar, registrar **cleanup-only**. Não repetir no mesmo boot.

## Investigação pendente — não repetir as builds atuais

- [x] daemon, exec direto, FIFO/readiness e identidade UID 0 pelo canal externo — comprovados na `hzh4.5`;
- [x] gate nativo de serviço externo — `java_root_service_external` persistido nas `hzh4.5`/`hzh4.6`;
- [x] gate estrito de divergências e diagnóstico `dfs:` — readbacks limpos e mensagens recuperadas na `hzh4.6`;
- [x] SELinux `0` e checkpoint `java_dfself_swappiness` na `hzh4.8` — resultado parcial seguido de reboot, não prova de estabilidade;
- [ ] explicar o reboot por código, kernel ou evidência recuperável, sem atribuir causa apenas ao último checkpoint;
- [ ] auditar uma fonte HZH4 real antes de alterar payload, ordem ou offsets;
- [ ] somente após evidência nova, definir se uma tentativa sucessora é justificável e como comprovar cleanup/KernelSU sem repetir as cadeias fracassadas.

Não compartilhe IMEI, serial, contas, localização ou identificadores de rede nos logs.
