# Roadmap — HZH4 V12

## Próxima revisão — `0.4.0` (aguardando teste com o aparelho carregado)

Decisão do usuário em 30/10/2026: a `0.4.0` só é aberta depois de uma tentativa **com o carregador
conectado** e do log correspondente em mãos. Ela deve carregar:

- [ ] leitura de bateria corrigida (broadcast fixo, origem visível, aviso em vez de bloqueio) — já na árvore;
- [ ] conclusão do teste carregado: se o aparelho sobreviver, a queda de tensão estava certa e a próxima etapa é o KernelSU; se cair igual, a alimentação está descartada e o alvo passa a ser o `selinux_state`/monitor seguro;
- [ ] bump de versão `0.4.0`, tag e notas de release com o que o novo log mostrar.

## Implementado na `0.3.16-hzh4.12`

- [x] correção da leitura de bateria da `0.3.15`: `BATTERY_PROPERTY_CAPACITY` pode responder "desconhecido" e o gate falhava aberto. A leitura passou para o broadcast fixo `ACTION_BATTERY_CHANGED` (`EXTRA_LEVEL`, `EXTRA_SCALE`, `EXTRA_STATUS`, `EXTRA_PLUGGED`), com a propriedade como reserva e a origem (`broadcast`/`property`/`indisponivel`) exibida no console e gravada no journal;
- [x] bateria abaixo de 50% sem carregador **avisa** em vez de bloquear, porque o risco é de quem aperta o botão;
- [x] cadeia `hzh4.7` mantida byte a byte; nada de offsets, ordem ou payloads muda;
- [x] versão `0.3.16-hzh4.12`, `versionCode 26`.

## Implementado na `0.3.15-hzh4.11`

- [x] leitura do resultado da `hzh4.10`: kernel vivo até ~0,5 s do corte, sem panic/Oops/AVC/RKP/DEFEX/watchdog, com `audit_lost=18770` e fila de auditoria estourando;
- [x] gate de bateria: recusa iniciar sem carregador e abaixo de 50%, com nível e estado no console e no journal;
- [x] **correção do gate:** ele nunca disparou no aparelho. `BATTERY_PROPERTY_CAPACITY` pode responder "desconhecido" e a condição falhava aberta; a leitura passou para o broadcast fixo `ACTION_BATTERY_CHANGED` (`EXTRA_LEVEL`/`EXTRA_SCALE`/`EXTRA_STATUS`/`EXTRA_PLUGGED`), com a propriedade como reserva, origem visível no console e aviso em vez de bloqueio abaixo de 50% sem carregador;
- [x] gravador sem `sync` global: `fsync` apenas do `k9.log`;
- [x] censo e destaques de todo o arquivo de evidência (`dfs:`, `avc`, `audit`, `panic`, `RKP/KDP/DEFEX/HDM`, `watchdog`, `zram`, `insmod`) mais o início do arquivo na interface;
- [x] cadeia `hzh4.7` mantida byte a byte (offsets, estágio, `df_self`, ordem e gates);
- [x] versão `0.3.15-hzh4.11`, `versionCode 25`, ainda sem APK sucessor validado fisicamente.

## Implementado na `0.3.14-hzh4.10`

- [x] cadeia `hzh4.7` mantida byte a byte (offsets, estágio, `df_self`, ordem e gates);
- [x] gravador corrigido: snapshot único do buffer via `dmesg`, seguido de `/dev/kmsg`, sem `sync` dentro do laço e com sincronizador destacado de 1 s;
- [x] evidência da `hzh4.9` explicada: o leitor ficava atrás da ponta viva e o arquivo terminava em `java_root_service_external`;
- [x] motivo do último reboot (`sys.boot.reason`, `ro.boot.bootreason`, `androidboot.*`) lido sem root, exibido no console e em “Evidência do kernel” e gravado no journal;
- [x] `PARTIAL_WAKE_LOCK` apenas durante a tentativa em primeiro plano, para o aparelho não suspender no meio da cadeia;
- [x] verificador estático exigindo o snapshot, o sincronizador destacado e a ausência de flush por linha;
- [x] versão `0.3.14-hzh4.10`, `versionCode 24`, ainda sem APK sucessor validado fisicamente.

## Implementado na `0.3.13-hzh4.9`

- [x] cadeia `hzh4.7` mantida byte a byte (offsets, estágio, `df_self`, ordem e gates);
- [x] gravador root lendo `/dev/kmsg`/`dmesg -w` para `k9.log` no armazenamento device-protected, com `sync` imediato em panic/BUG/AVC e rotação em 512 KiB;
- [x] marcadores `@app <epoch_ms> <fase>` e `@recorder start epoch/uptime` para correlacionar kernel e app;
- [x] importação de `pstore`/`ramoops`/`last_kmsg` e leitura sem root na abertura do app;
- [x] bloco “Evidência do kernel” na interface com a idade da gravação;
- [x] verificador estático exigindo que o gravador não toque em `insmod`, `df_self`, `kko`, `execve` ou `/dev/df*`;
- [x] versão `0.3.13-hzh4.9`, `versionCode 23`, sem APK sucessor validado fisicamente.

## Implementado na `0.3.12-hzh4.7`

- [x] alvo único SM-G990E/r9s, Android 16/API 36, patch 2026-08-05 e HZH4 exato;
- [x] preflight Java/nativo, backup, readback e trigger único em foreground;
- [x] crash_dump, vendor e libbase no gate comum: qualquer divergência de rodada 0 aborta antes de armar;
- [x] diagnóstico `dfs:`/`denied` e checkpoints separados para SELinux, swappiness e writeback, sem substituir os gates;
- [x] staging `libbase::StringPrintf` de 1.168 bytes, sem alterar hook/staging/offsets;
- [x] script posicionado antes do trigger e worker que cria `dfEX` e sai de `libbase` por `execve`;
- [x] FIFO `/dev/dfFC`, readiness antes de `dfm0` e primeira identidade UID 0 já pelo canal externo;
- [x] ausência de socket, launch em background, peer credentials, SIGSTOP e SIGKILL no caminho ativo;
- [x] `prepareRootRestoration` com tráfego interrompido por `join()` e nenhum comando root na janela do hook;
- [x] `closeWindow` imediatamente após o primeiro UID 0, restauração verificada e nova identidade UID 0 após cleanup rc 0;
- [x] `verifyRootEnvironment` somente após cleanup, mantendo `dmesg`, SELinux `0`, swappiness `0` e `/dev/dfWB` antes do KernelSU;
- [x] gate nativo `df`/`dfEX`/`dfm0` que continua bloqueando restauração sem prova externa;
- [x] estados separados `root-only`, `cleanup-only` e root + KernelSU;
- [x] `kko` HZH4, Manager 32601 e provas 32601/UAPI 2/LKM mantidos por hash e readback.

## Validação, publicação e falha física da `hzh4.8`

- [x] 29 testes web, 12 testes Python, TypeScript/Vite, derivações por hash, verificador estrutural, `sh -n`, `git diff --check` e `npx cap sync android`;
- [x] CI `40932466638` verde: montagem AArch64/JNI, testes Android e `assembleDebug`;
- [x] pré-release `v0.3.12-hzh4.8` publicada no commit `6613bfe0ee28771c1c459ddaf4a20bb43219f0f3`, com APK de 8.501.148 bytes e SHA-256 `01299379b5c8efd2fa5fcb573a32000d1fc18be5e087282abc99c59a01b36df6`;
- [x] teste físico: readbacks vendor `0/653`, libbase `0/73`, stray `0`, trampoline `0/1`, canal externo pronto, UID 0 e SELinux `0`;
- [x] resultado: **reboot após `java_dfself_swappiness`**, sem núcleo KernelSU, `insmod`, mounts, cleanup ou segundo UID 0. Release marcada **NÃO REPITA ESTA BUILD**.

O último checkpoint não prova que a leitura de swappiness causou o reboot. Build/testes e os resultados parciais não comprovam estabilidade, cleanup ou KernelSU.

## Validação, publicação e falha física da `hzh4.7`

- [x] 29 testes web, 12 testes Python, build TypeScript/Vite, derivações por hash, verificador estrutural, `sh -n` e `git diff --check`;
- [x] `npx cap sync android` local e na CI;
- [x] CI `40926790005` verde: montagem AArch64/JNI, testes Android, `assembleDebug` e publicação;
- [x] pré-release `v0.3.12-hzh4.7` publicada no commit `4bfe6ada7d510b3a4690d5d7e3caf237ba0ab13d`, com APK de 8.499.176 bytes e `SHA256SUMS.txt`;
- [x] teste físico: UID 0 e `native_restore_trampoline_verified`, seguidos de **reboot antes de `native_restore_quiesced`**, sem segundo UID 0, cleanup completo ou KernelSU. Release marcada **NÃO REPITA**.

A restauração antecipada não corrigiu o reboot. O código atual volta a esse estado somente como baseline de estudo, não como recomendação de teste.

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
- **`hzh4.7`:** UID 0 e trampoline restaurado/verificado; reboot antes de `native_restore_quiesced`, sem cleanup completo ou KernelSU; não repetir.
- **`hzh4.8`:** UID 0 e SELinux `0`; reboot após `java_dfself_swappiness`, sem `insmod`, KernelSU ou cleanup; não repetir.

## Rollback para investigação — sem sucessora liberada

- [x] reverter o experimento `6613bfe` (`hzh4.8`) ao código da `hzh4.7`, preservando estes resultados e os avisos das duas releases;
- [x] manter o alvo HZH4 exato, provas de UID, readbacks, cleanup obrigatório, logs recuperáveis e bloqueio de perfis incompatíveis;
- [x] trocar os recursos do ícone sem alterar offsets, payloads ou a cadeia de root;
- [ ] identificar uma causa sustentada por código/kernel/fonte auditável antes de propor qualquer nova tentativa;
- [ ] obter e revisar uma implementação HZH4 real ou evidência de kernel que explique a falha, sem depender de README em cache, delays ou reordenação.

A V12 permanece **experimental-derived**. Não existe checklist de repetição da `hzh4.7`/`hzh4.8`: ambas já reiniciaram. `root-only` e `cleanup-only` são estados parciais, nunca sucesso completo. Nenhum APK sucessor foi publicado neste rollback.
