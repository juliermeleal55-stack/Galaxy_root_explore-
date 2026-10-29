# Pesquisa HZH4 — SM-G990E / Android 16

Revisão: 29/10/2026. Este documento registra as evidências físicas de UID 0 das `hzh4.2`/`hzh4.3`, o reboot da `hzh4.3` antes de `native_restore_quiesced` e o desenho ainda não validado da `hzh4.4`; nada disso é evidência de cleanup completo ou KernelSU em hardware.

## Alvo confirmado

```text
Modelo:      SM-G990E
Dispositivo: r9s / Exynos 2100
Android:     16 / API 36
Patch:       2026-08-05
Firmware:    G990EXXSOHZH4
Kernel:      5.4.242-32179049-abG990EXXSOHZH4
```

## Resultado físico da V11

A V11 (`0.3.11`, commit `fce26ae`) foi seguida de `SWRESET` e `PANIC: Attempted to kill init! exitcode=0x0000000b`, com a fase persistida `native_dfself_broker_trigger`. Não houve evidência de daemon ou UID 0. Os `last_kmsg` recuperados não continham o call trace do evento; portanto não se atribui o reboot a uma única instrução.

Uma inspeção read-only da `libc++.so` HZH4 confirmou um defeito real de staging:

| Item | Valor |
| --- | --- |
| Destino V11 | `0x0f6d80` |
| Estágio V11 | 1.328 bytes |
| Próximo `PT_LOAD` RW / `.data.rel.ro` | `0x0f6d80` |
| Página | 4.096 bytes |
| Slack executável restante | 640 bytes |
| Caverna suficiente | nenhuma |

A V11 não deve ser repetida. Readback correto provava escrita, não que o destino fosse utilizável.

## Estratégia V12

A V12 usa outra biblioteca e outro hook, medidos na imagem HZH4:

- `/system/lib64/libbase.so`;
- `android::base::StringPrintf` em `0x17e20`;
- staging em `0x2bb60`;
- primeira instrução `0xd104c3ff` (`sub sp, sp, #0x130`);
- estágio compacto de 1.168 bytes.

A preparação grava o estágio com trampoline desarmado, faz settling, arma explicitamente e dispara uma vez. O serviço inline usa gate UID/TID e mutex por boot. `dfm0` não é prova de root; a identidade UID 0 é independente.

O NDK rejeitou diferenças de rótulos em `.if` após o padding, tanto com símbolos globais quanto locais. A montagem usa agora guardas estruturais `.org 1160`/`.org 1168`; qualquer crescimento além do estágio falha, e o nativo repete a exigência 1160/1168 antes de escrever. Nenhum offset foi alterado por essa correção.

## Resultados físicos da `hzh4.2` e da `hzh4.3`

Na `hzh4.2`, o log recuperado após reboot mostrou `native_daemon_ready`, o comando de identidade concluído, saída exata `0` e `root identity confirmed` com `dfROOTED` novo. Portanto o root temporário funcionou naquele boot. Em seguida houve `window closed early` e `@phase native_cleanup`, sem `java_native_restored`, deploy ou qualquer RC de KernelSU.

A revisão encontrou tráfego de `SystemProperties` ainda ativo durante a restauração. A `hzh4.3` passou a interromper essa thread com `join()`, restaurar/verificar o trampoline e separar quiescência, estágio e cache drop em checkpoints.

No novo teste físico, daemon e UID 0 voltaram a ser comprovados. A limpeza avançou até `native_restore_trampoline_verified`, com `0/1 bad` no readback. O log termina antes de `native_restore_quiesced`: o aparelho reiniciou durante a janela de 250 ms já desarmada, sem restauração do estágio, `native_cleanup_complete`, deploy ou KernelSU. A sincronização corrigiu um defeito real e mudou o último checkpoint, mas não evitou o reboot e não identifica sua causa.

A revisão do assembly também constatou que o worker do serviço root continua executando o próprio estágio em `libbase`. Restaurar esse código sem retirar o worker dele pode destruir o daemon. Esse problema de ciclo de vida é relevante para a próxima correção, porém não explica sozinho o evento atual, que ocorreu antes da escrita de restauração do estágio. Nenhuma das duas builds deve ser repetida enquanto o motivo do reboot e o ciclo de vida do worker não forem tratados.

## Revisão `hzh4.4` — canal root fora do estágio

O Java obtém o PID do worker pela API pública `LocalSocket.getPeerCredentials()` no socket já existente, sem aumentar o estágio. A run `40909464753` rejeitou a tentativa anterior de publicar o PID em assembly porque o código chegou a 1.208 bytes; a release foi pulada. A correção remove integralmente essa adição e preserva o layout original de 1.168 bytes, sem mover `.org` ou offsets. Após a primeira identidade UID 0, o Java usa o socket original para iniciar `/system/bin/setsid /system/bin/sh` com o script extraído. O daemon usa `/system/bin/sh`, não um payload em memória anônima executável, e cria o FIFO `/dev/dfFC`. Um descriptor read-write próprio evita EOF entre escritores; readiness/RC antigos são removidos com rc 0, `/dev/dfFR` precisa conter exatamente `READY=1` novo, e o canal precisa repetir o round trip `id -u = 0` antes de ser autoritativo.

Depois da transferência, o Java interrompe o tráfego de propriedades, envia SIGSTOP ao PID obtido por peer credentials e exige `State: ... T` no procfs. Só então chama `nativeMarkStageWorkerStopped()`. O nativo consulta o gate antes de qualquer escrita em `libbase`, inclusive no cleanup por timeout/erro. Sem confirmação, trampoline e estágio permanecem intactos e o cleanup retorna erro. Com o worker parado, o trampoline é restaurado/verificado, seguido da quiescência desarmada e do estágio. Após rc 0, o Java envia SIGKILL e exige que `/proc/<pid>` deixe de existir antes do deploy/loader KernelSU.

A ordem evita duas operações perigosas: matar o worker enquanto sua morte ainda pode reentrar no hook armado e sobrescrever instruções que ele ainda executa. Os checkpoints `java_root_channel_ready`, `java_stage_worker_stopped`, `native_stage_worker_stopped` e `java_stage_worker_disposed` tornam a sequência recuperável. Essa é uma correção de defeito de ciclo de vida, **não uma causa comprovada do reboot da `hzh4.3` nem uma validação física da `hzh4.4`**.

A run `40910497226` passou nos testes web/Android, montagem NDK e `assembleDebug` e publicou `v0.3.12-hzh4.4` no commit `9cad554a65a5caabc765059047bfdb5a73e94d84`. Isso comprova build e empacotamento, não execução segura no aparelho.

## Base e derivação

| Fonte | Uso |
| --- | --- |
| `diabl0w/DFRoot` | arquitetura DirtyFrag e pesquisa original |
| `kurtulusakyuz/dfroot-s21` `5770730529430497d964dba91591df279e994c81` | executor S21, `df_self`, KernelSU e suporte |
| `saadelasfur/proprietary_vendor_samsung_r9x` HZH4 ZTO | inventário read-only de boot/vendor/system |

`scripts/build_hzh4_port.py` exige fontes com hashes conhecidos e `__versions` vazio. A única transformação é a string de vermagic HZC2→HZH4, de mesmo comprimento, com prefixo/sufixo byte-idênticos.

| Artefato derivado | SHA-256 |
| --- | --- |
| `df_self` HZH4 | `1394aa2cb914e4390fc21ebb76199a5bf60861f6464c52868297a2a294aaf4bd` |
| `kko` HZH4 | `3fdc5c2d9e3e06ea0911d4452e9741d63f9883cb2dd4dbf731e9563b86fec4ae` |

O `kko` e o Manager fixados usam UAPI 2. O `kko` contém a constante de versão 32601 em `do_get_info`. O userspace `ksud` desse snapshot declara UAPI 4, mas seu subcomando `debug info` somente instala/encontra o fd `[ksu_driver]` e lê a estrutura comum `GET_INFO`, sem exigir igualdade prévia de UAPI. Por isso o loader o restringe a esse diagnóstico e não executa estágios `ksud` dependentes de UAPI; mounts e a interface do Manager usam `mrun.sh`/`ksudshim.sh`. A prova continua exigindo os valores informados pelo **kernel**: 32601/UAPI 2/LKM.

## Alvo vendor

O inventário read-only do vendor HZH4 identificou `/vendor/lib64/libstagefright_flacdec.so` com 106.120 bytes. O `df_self` tem 10.448 bytes. O Java pode receber tamanho zero por restrição de metadados; por isso o nativo deve ler o último bloco necessário pela ponte `crash_dump` antes da escrita e verificar todo o payload depois. O inventário textual está em [HZH4_VENDOR_LIB64.md](HZH4_VENDOR_LIB64.md).

## Limites abertos

Alterar vermagic não comprova compatibilidade. Continuam pendentes no aparelho real:

- readiness/UID 0 pelo FIFO, SIGSTOP/`T`, gate nativo, descarte do worker e restauração completa sem reboot na `hzh4.4`;
- motivo de qualquer reboot restante, sem inferir causalidade apenas do último checkpoint;
- imports do `kko`, `insmod`, mounts/services e comportamento do Manager;
- CFI/PAC, RKP, DEFEX e SELinux durante a etapa KernelSU;
- identidade UID 0 posterior à carga e estabilidade do daemon FIFO após mounts;
- remoção de root/LKM no reboot e inventário dos arquivos remanescentes.

A implementação é orientada por pesquisa e permanece **experimental-derived**. Nenhuma fase posterior deve ser descrita como validada antes de evidência física revisável.
