# Pesquisa HZH4 — SM-G990E / Android 16

Revisão: 29/10/2026. Este documento registra as evidências físicas das `hzh4.2`–`hzh4.8`. Houve UID 0 real em várias revisões, mas nenhuma evidência de cleanup completo ou KernelSU em hardware. A `hzh4.7` reiniciou antes da quiescência; a `hzh4.8` reiniciou após `java_dfself_swappiness`. O estado atual reverte a `hzh4.8` para estudar o problema, sem revalidar a `hzh4.7` nem autorizar repetição de qualquer uma delas.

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

A preparação grava o estágio com trampoline desarmado, faz settling, arma explicitamente e dispara uma vez. O estágio usa gate UID/TID e mutex por boot. Na `hzh4.5`, o worker sai desse código por `execve` antes de publicar o serviço. `dfEX`/`dfm0` não são prova de root; a identidade UID 0 pelo FIFO é independente.

O NDK rejeitou diferenças de rótulos em `.if` após o padding, tanto com símbolos globais quanto locais. A montagem usa agora guardas estruturais `.org 1160`/`.org 1168`; qualquer crescimento além do estágio falha, e o nativo repete a exigência 1160/1168 antes de escrever. Nenhum offset foi alterado por essa correção.

## Resultados físicos da `hzh4.2` e da `hzh4.3`

Na `hzh4.2`, o log recuperado após reboot mostrou `native_daemon_ready`, o comando de identidade concluído, saída exata `0` e `root identity confirmed` com `dfROOTED` novo. Portanto o root temporário funcionou naquele boot. Em seguida houve `window closed early` e `@phase native_cleanup`, sem `java_native_restored`, deploy ou qualquer RC de KernelSU.

A revisão encontrou tráfego de `SystemProperties` ainda ativo durante a restauração. A `hzh4.3` passou a interromper essa thread com `join()`, restaurar/verificar o trampoline e separar quiescência, estágio e cache drop em checkpoints.

No novo teste físico, daemon e UID 0 voltaram a ser comprovados. A limpeza avançou até `native_restore_trampoline_verified`, com `0/1 bad` no readback. O log termina antes de `native_restore_quiesced`: o aparelho reiniciou durante a janela de 250 ms já desarmada, sem restauração do estágio, `native_cleanup_complete`, deploy ou KernelSU. A sincronização corrigiu um defeito real e mudou o último checkpoint, mas não evitou o reboot e não identifica sua causa.

A revisão do assembly também constatou que o worker do serviço root continua executando o próprio estágio em `libbase`. Restaurar esse código sem retirar o worker dele pode destruir o daemon. Esse problema de ciclo de vida é relevante para a próxima correção, porém não explica sozinho o evento atual, que ocorreu antes da escrita de restauração do estágio. Nenhuma das duas builds deve ser repetida enquanto o motivo do reboot e o ciclo de vida do worker não forem tratados.

## Resultado físico da `hzh4.4`

A run `40909464753` rejeitou uma tentativa de publicar PID em assembly porque o estágio chegou a 1.208 bytes. A run `40910497226` depois passou com 1.168 bytes e publicou `v0.3.12-hzh4.4` no commit `9cad554a65a5caabc765059047bfdb5a73e94d84`. Isso comprovou build, não segurança física.

No teste real, o journal ficou em `state=running`, `phase=java_root_confirmed`. Houve UID 0 e `dfROOTED` novo, mas o aparelho reiniciou antes de `java_root_channel_ready`. O socket chegou a fornecer a primeira identidade; o FIFO externo, SIGSTOP/SIGKILL, cleanup e KernelSU não foram exercitados. Portanto o resultado é **root-only/interrompido**, e essa build não deve ser repetida. O reboot não comprova nem refuta a hipótese de ciclo de vida que ela pretendia testar.

## Revisão `hzh4.5` — exec direto para o daemon externo

O script passa a ser posicionado antes de `nativeRunAll`. Depois do `wait4` do loader confiável, o próprio worker cria `/dev/dfEX` e executa `execve("/system/bin/sh", [sh, script, NULL], NULL)`. O estágio não contém mais socket, accept-loop, `sh -c` ou publicação de `dfm0`; não existem launch `setsid ... &`, peer credentials, SIGSTOP ou SIGKILL no caminho ativo.

O daemon cria `/dev/dfFC`, mantém um descriptor read-write, publica `/dev/dfFR` com `READY=1` e só então cria `/dev/dfm0`. Assim, a primeira prova UID 0 já usa um processo que deixou `libbase`. O Java então interrompe o tráfego com `join()` e chama `nativeMarkRootServiceExternal()`. O nativo bloqueia qualquer restauração na presença de `df`, `dfEX` ou `dfm0` sem essa prova, cobrindo worker antes do exec, exec falho, timeout e perda de foreground.

Antes do cleanup, o FIFO precisa comprovar `/dev/dfWB`, SELinux `0` e swappiness `0`; o `df_self` retorna sucesso mesmo quando essas mitigações não terminam, portanto UID 0 e rc do `insmod` não bastam. Falha nos gates bloqueia KernelSU sem apagar a prova UID 0. Após restauração rc 0, o Java repete UID 0 antes de permitir o deploy/loader.

A sucessora preserva os guardas `.org` 1160/1168 e os offsets HZH4. A CI `40917000177` concluiu testes, montagem NDK e `assembleDebug`, publicando a `v0.3.12-hzh4.5` no commit `91959c65e6542206e14933495b2e7352bc0f4006`. A CI comprovou build, não correção física.

### Resultado físico da `hzh4.5`

A tentativa comprovou staging de 1.168 bytes, readback de libbase, hook armado, `dfEX`, exec direto, FIFO/readiness e round trip com `id -u` exatamente `0` e `dfROOTED` fresco. O journal ficou em `state=running`, `phase=java_root_service_external`, boot `3f2d41cc-b1ab-42ac-a87b-86eeb9ab5da1`. Portanto o transporte externo e o gate de serviço foram exercitados, ao contrário da `hzh4.4`.

O aparelho então reiniciou. O log termina após o gate `/dev/dfWB`, sem saída comprobatória, e não contém SELinux `0`, swappiness `0`, cleanup ou KernelSU. O vendor apresentou **2/653 divergências na rodada 0** e zero na rodada 1; o antigo `stray meter: 0` não incluía esse caminho. Isso é uma divergência real de readback, não uma causa de reboot demonstrada. O resultado é **root-only/interrompido**, e a `hzh4.5` não deve ser repetida.

Leitura ADB posterior, sem nova exploração, confirmou `/sys/block/zram0/backing_dev`, `writeback_limit` e `writeback_limit_enable`. Assim, pathname inexistente não explica a falta de `dfWB`. `/proc/swaps` e `/proc/sys/vm/swappiness` foram negados sem root; SELinux retornou `1` depois do reboot, valor que não descreve a tentativa. A existência dos arquivos tampouco comprova `filp_open`, resolução de símbolos ou escritas durante o `df_self`.

## Revisão `hzh4.6` — divergência fail-closed e diagnóstico interno

O readback do vendor passa a alimentar o medidor comum de divergências de primeira rodada. Qualquer valor diferente de zero em crash_dump, vendor ou libbase aborta antes de `native_arm_hook`, sem permitir que uma retry posterior apague a incerteza. Nenhum offset, tamanho do estágio ou byte do assembly muda.

Depois de UID 0, o app captura pelo FIFO as últimas 40 linhas de `dmesg 2>&1 | grep -E 'dfs:|denied'`, apenas como diagnóstico. O `df_self` imprime etapas com prefixo `dfs:` e tem várias saídas antecipadas que ainda retornam zero; essas linhas podem localizar uma saída sem substituir os gates. SELinux `0`, swappiness `0` e `/dev/dfWB` são então verificados nessa ordem, cada um com checkpoint próprio. Falha continua fail-closed e preserva a prova UID 0. Não há evidência física de que essa revisão evite o reboot.

### Resultado físico da `hzh4.6`

A tentativa eliminou as divergências da rodada 0: crash_dump **0/82**, vendor **0/653**, libbase **0/73**, stray **0** e trampoline **0/1**. Hook, exec direto, FIFO/readiness, `exactReady=true`, `id -u = 0`, `dfROOTED` fresco e `java_root_service_external` foram confirmados. As últimas mensagens internas foram `dfs: permissive set`, `dfs: swappiness 0` e `dfs: wb closed`; elas não comprovam os RCs de escrita nem o conteúdo efetivo dos sysctls.

O journal ficou em `state=running`, `phase=java_dfself_selinux`, boot `c61cb0f1-65ed-42af-899e-f7cc9ca019b6`, atualizado às **14:32:09.871 -0300**. Não houve retorno dos gates seguintes, cleanup ou KernelSU. O aparelho travou em tela azul e o usuário precisou forçar o reinício pelos botões; o reset das **14:32:54 -0300** foi registrado como **MP/PINRESET**, não como um novo KP/SWRESET. O resultado é root-only/interrompido e a build não deve ser repetida.

O pacote `dumpstate_lastkmsg_20261029_143254_18_MP.log.gz` era ZIP. Seu `dumpstate_lastkmsg.lst` tinha 56.826 bytes, continha somente o bootloader e terminava em `Starting kernel...`, sem call trace. O histórico mostrou um KP anterior às **12:49:21 -0300**, com `Attempted to kill init! exitcode=0x00000600`; esse evento não é atribuído à hzh4.6. No código Android 16, `0x600` é compatível com `_exit(6)` no caminho de `SIGABRT`, mas não identifica a falha que o originou. Zram, KDP/RKP e o checkpoint SELinux continuam sem causalidade demonstrada para o travamento das 14:32. A expiração de 300 segundos também não se encaixa no intervalo de aproximadamente 45 segundos entre o checkpoint e o reset manual.

## Revisão `hzh4.7` — restauração antes dos comandos de ambiente

A hzh4.6 executava `dmesg` e os três gates enquanto `libbase` ainda estava modificada; o cleanup só era liberado depois deles. Como o worker já havia saído de `libbase` por `execve` e o primeiro UID 0 já usava o FIFO externo, essa espera era uma janela evitável.

A nova ordem é: primeiro UID 0 → `prepareRootRestoration` → interrupção do tráfego e `closeWindow` → restauração nativa rc 0 → segundo UID 0 → `verifyRootEnvironment` com `dmesg`, SELinux, swappiness e `dfWB` → KernelSU. Nenhum offset, byte do assembly, módulo ou critério de evidência muda. O verificador rejeita comandos `df_self` entre `java_root_confirmed` e `java_native_restored`. Essa mudança reduz a janela do hook, mas não estabelece que ela era a causa nem promete evitar outro travamento.

### Resultado físico da `hzh4.7`

A tentativa comprovou UID 0 e `native_restore_trampoline_verified`, mas o aparelho reiniciou antes de `native_restore_quiesced`. Não houve segundo UID 0, cleanup completo ou KernelSU. Portanto, antecipar a restauração não corrigiu o reboot e esta build também está marcada **não repetir**.

## Revisão e resultado físico da `hzh4.8`

A `hzh4.8` (`6613bfe0ee28771c1c459ddaf4a20bb43219f0f3`) antecipou os gates de ambiente e separou o núcleo KernelSU antes do cleanup. A CI `40932466638` passou e a pré-release continha um APK de 8.501.148 bytes, SHA-256 `01299379b5c8efd2fa5fcb573a32000d1fc18be5e087282abc99c59a01b36df6`. Isso validou build e ordem estática, não o aparelho.

No teste físico, vendor/libbase/stray/trampoline tiveram readbacks limpos (`0/653`, `0/73`, `0`, `0/1`). O canal externo ficou pronto, UID 0 e SELinux `0` foram comprovados. O último checkpoint persistido foi **`@phase java_dfself_swappiness`** e o aparelho reiniciou. Não houve `insmod` do `kko`, mounts, núcleo KernelSU, cleanup ou segundo UID 0.

Consequências:

- a reordenação “núcleo antes do cleanup” não chegou a ser exercitada e não pode ser apresentada como correção;
- o checkpoint de swappiness delimita a janela observada, mas não prova que ler esse sysctl causou o reboot;
- KernelSU, `mrun` e mounts não explicam este evento, pois não foram iniciados;
- `libbase` ainda modificada e o estado deixado pelo `df_self` continuam hipóteses a investigar, sem causalidade demonstrada;
- a release está marcada **NÃO REPITA ESTA BUILD** e seu experimento foi revertido no código; a `hzh4.7` restaurada continua fisicamente reprovada.

## Revisão `hzh4.9` — instrumentação antes de qualquer novo palpite

Sete revisões (`hzh4.2`–`hzh4.8`) falharam depois de UID 0 e nenhuma deixou a mensagem final do kernel. O `dumpstate_lastkmsg` recuperado após a `hzh4.6` continha somente o bootloader e terminava em `Starting kernel...`. Um panic desliga as outras CPUs antes do reboot, então nenhum processo em userspace — inclusive um coletor root — é escalado durante a falha; o que sobrevive é `pstore`/`ramoops`.

A `hzh4.9` muda somente a coleta, nunca o exploit:

- offsets, estágio, `df_self`, alvo vendor, ordem e gates idênticos aos da `hzh4.7`;
- gravador no primeiro canal root lendo `/dev/kmsg` e anexando em `k9.log` no armazenamento device-protected, com `sync` imediato em linhas de panic/BUG/AVC;
- marcadores `@app <epoch_ms> <fase>` por checkpoint e `@recorder start epoch=... uptime=...` para correlacionar os dois relógios;
- importação de `pstore`/`ramoops`/`last_kmsg` quando acessíveis;
- leitura de `pstore`/`last_kmsg` **sem root** na abertura do app e exibição em “Evidência do kernel”.

Ordem de leitura do resultado: se a última linha persistida for uma mensagem de kernel com `BUG`/`Oops`/`RKP`/`KDP`/`avc: denied`, ela nomeia a falha; se o arquivo terminar exatamente no checkpoint `java_dfself_swappiness` sem mensagem de kernel, o corte é compatível com morte de userspace/`system_server` ou com perda do buffer, e a próxima hipótese deve ser separada por um experimento que não repita a cadeia.

## Resultado físico da `hzh4.9` (30/10/2026) — o gravador perdeu o fim do log

A `hzh4.9` foi instalada e executada no aparelho. Ela chegou a UID 0 real, com `native_df_self_verified` (10448 B, 0/653 de divergência), `native_libbase_hzh4_prepared` (1168 B em `0x2bb60`, 0/73), `native_hook_armed` (16 B em `0x17e20`, 0/1), `native_daemon_ready` (`***EXTERNAL FIFO ROOT SERVICE***`, `/dev/dfm0`), `java_root_channel_ready exactReady=true`, `id -u` = 0 → `dfROOTED` e `native_restore_trampoline_verified`. Depois disso o aparelho reiniciou e o bootloader registrou um motivo de classe numérica `0x9`.

Cronologia alinhada pelo `@app`/`@recorder` (UTC, 30/10/2026): `java_flight_recorder` 12:59:58.839 → `java_root_identity` .845 → `java_root_confirmed` 13:00:00.371 → `java_root_service_external` 13:00:00.377. Identidade→root levou 1526 ms; root→serviço externo, **6 ms**. O trecho final do log do kernel terminava na retomada de suspensão (`PM: Timekeeping suspended for 4.095 seconds`, RTC 12:56:51), ou seja, **três minutos antes** do corte, e sem nenhuma linha de panic/`BUG`/`AVC`/RKP/DEFEX.

Isso não era silêncio do kernel: era o gravador atrasado. A `hzh4.9` chamava `sync()` dentro do laço de leitura e o padrão `*watchdog*` casava com dezenas de linhas do backlog de retomada, disparando um flush completo do sistema de arquivos por linha. O leitor ainda estava escrevendo as linhas de 12:56:51 quando o aparelho caiu em 13:00:00.4, então o `printk` do módulo e qualquer mensagem final nunca chegaram ao arquivo. A lição vale para qualquer coleta durante um crash: **a cópia do buffer tem que ser uma chamada só, e a durabilidade tem que ser assíncrona**.

## Revisão `hzh4.10` — evidência que chega ao fim

- snapshot único com `dmesg` antes de qualquer outra coisa (o ring buffer é o único conteúdo destruído pelo reboot), seguido de `/dev/kmsg` ao vivo;
- nenhum `sync` no laço; um processo separado sincroniza a cada segundo;
- importação de `pstore`/`last_kmsg` depois do snapshot;
- motivo do último reboot lido **sem root** (`sys.boot.reason`, `ro.boot.bootreason`, `androidboot.*` em `/proc/cmdline`), mostrado no console e em “Evidência do kernel” e gravado no journal antes de qualquer execução;
- `PARTIAL_WAKE_LOCK` durante a tentativa, porque a `hzh4.9` suspendeu no meio da cadeia.

`0x9` continua **não decodificado**: não há mapeamento público dos códigos numéricos de reboot da Samsung. O valor bruto é exibido, sem interpretação inventada. A classificação útil virá da combinação `sys.boot.reason` + presença/ausência de cauda em `pstore`.

## Resultado físico da `hzh4.10` (30/10/2026) — o kernel não imprime esta morte

O gravador corrigido funcionou: o `k9.log` chegou ao fim do buffer, com a última linha do kernel a ~0,5 s do corte e o aparelho escrevendo `synaptics_ts`, `[SSP]` e `max77705` em intervalos de milissegundos até parar. Nenhuma linha de `panic`, `BUG`, `Oops`, `SError`, `RKP`, `KDP`, `DEFEX`, `HDM` ou `watchdog`; nenhuma `avc: denied` — mas `audit_lost=18770`, `audit: kauditd hold queue overflow`, `audit_backlog_limit=64` e `audit_rate_limit=5` mostram que as negativas **estão sendo descartadas**, então a ausência de AVC não prova ausência de negação.

Marcadores: `java_flight_recorder` 13:35:03.482, `java_root_identity` 13:35:03.503, `java_root_confirmed` 13:35:05.021, `java_root_service_external` 13:35:05.031 (UTC). A cadeia levou ~1,55 s do gravador ao corte.

O dump do bootloader no `pstore` registra `[BLDP] reboot_reason = 0x4`, `[HDM] allow all permissions`, `[UFS] Set FMP : start = 126464, end = 3206143`, `set_wp_via_smu : entry = 3, ret = 0x0` e `[BORE] init_boot_reset_buffer`. `ro.boot.bootreason` e `sys.boot.reason` **não são legíveis** neste firmware (só `verifiedbootstate`, `warranty_bit`, `flash.locked`, `veritymode` e `em.status`), então o app mostra o que existe e não decodifica `0x4`.

Interpretação registrada: morte que o kernel não imprime não foi causada pelo kernel. As classes restantes são alimentação sob carga (o log mede `max77705_fg_read_current` entre 0,86 A e 0,98 A com 20% de bateria) e reset do monitor seguro (HDM/FMP/SMU aparecem no dump do bootloader). A `hzh4.11` testa a primeira isolando as variáveis que controlamos — carregador, nenhum `sync` global — e torna visível o arquivo inteiro, que antes era exibido só no fim.

Correção registrada em 30/10/2026: o bloqueio por bateria da `hzh4.11` **nunca disparou no aparelho**. A leitura usava `BATTERY_PROPERTY_CAPACITY`, que pode responder "desconhecido"; com `level = -1` a condição `level >= 0 && level < 50` era falsa e a cadeia seguia. Um gate que passa em silêncio é pior que nenhum gate: ele sugere um controle que não existe. A leitura passou para o broadcast fixo `ACTION_BATTERY_CHANGED` (`EXTRA_LEVEL`, `EXTRA_SCALE`, `EXTRA_STATUS`, `EXTRA_PLUGGED`), com a propriedade apenas como reserva, a origem registrada no journal e aviso em vez de bloqueio.

## Pesquisa externa e comparação de código em 29/10/2026

- [GhostLock A17](https://github.com/mobilehackinglab/ghostlock-a17), revisão pública `eddefdda015cef713df4753d2665cb4a52f5b65d`, é um port para SM-A175F/Android 16/GKI 6.12. A busca na árvore e na API não encontrou perfil r9s/G990E/HZH4; não há base para transplantá-lo.
- [Root My Galaxy](https://github.com/BuSung-dev/Root-My-Galaxy) e [seu feed de payloads](https://github.com/BuSung-dev/Root-My-Galaxy-Payloads) não continham perfil r9s/HZH4 nas revisões públicas consultadas. O [issue #789](https://github.com/BuSung-dev/Root-My-Galaxy/issues/789) descreve exatamente SM-G990E/Android 16/patch 2026-08-05/kernel HZH4, mas permanecia aberto e sem comentários; é uma solicitação, não uma solução.
- O índice de busca ainda mostra o README de `meesam4687/dfroot-s21fe`, fork que alega KernelSU no HZH4. O repositório, clone e API retornam 404 e nenhum commit/código foi obtido. Suas alegações são **não auditadas**. Foreground e ausência de OverlayFS perto de `/system`, mencionados nesse README, já não distinguem a `hzh4.8`: ela executava em foreground e reiniciou antes de qualquer mount.
- A correção upstream [`f7068d9f39c58e8f4cac19d4de77f3704f1d38cf`](https://github.com/diabl0w/DFRoot/commit/f7068d9f39c58e8f4cac19d4de77f3704f1d38cf) escrevia `jmpback`/instrução original no buffer efetivamente usado. O port HZH4 já modifica `stage_data` antes de `pad16()` copiar o estágio e verifica os 1.168 bytes gravados; reaplicar esse diff não seria uma correção nova.
- O `df_self` fixado escreve SELinux, limites de writeback do zram e swappiness, retornando zero mesmo com saídas antecipadas. O UID 0 e os gates não demonstram que todas as escritas são estáveis. Antes de outra cadeia, é necessário evidencear o estado deixado por esse módulo/hook no HZH4 exato, não alterar offsets ou adicionar delays ao acaso.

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

Alterar vermagic não comprova compatibilidade. As investigações ainda abertas são:

- causa dos reboots da `hzh4.7`/`hzh4.8`, sem inferi-la apenas do último checkpoint;
- comportamento do `df_self` e do hook `libbase` no kernel/binários HZH4 exatos;
- imports do `kko`, CFI/PAC, RKP, DEFEX e SELinux durante uma eventual etapa KernelSU — a `hzh4.8` não chegou a exercitá-los;
- cleanup, mounts/services, Manager, identidade posterior à carga e inventário de arquivos remanescentes, todos ainda sem prova física.

A implementação permanece **experimental-derived**. Estes itens não formam um roteiro para repetir as builds reprovadas: uma sucessora só deve ser proposta com evidência técnica nova e auditável, e nenhuma fase posterior pode ser descrita como validada antes de evidência física revisável.
