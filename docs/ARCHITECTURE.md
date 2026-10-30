# Arquitetura ativa — HZH4 V12

A revisão `0.3.16-hzh4.12` contém somente o executor experimental para **SM-G990E/r9s, Android 16/API 36, patch 2026-08-05, G990EXXSOHZH4 e kernel 5.4.242-32179049-abG990EXXSOHZH4**. Não há compatibilidade aproximada nem sucesso simulado. Este é um **rollback da `hzh4.8` para investigação**, não uma correção: a `hzh4.7` reiniciou antes de `native_restore_quiesced` e a `hzh4.8` reiniciou após `java_dfself_swappiness`, ambas sem cleanup completo ou KernelSU. Não repita nenhuma das duas. A `hzh4.9` e a `hzh4.10` mantêm essa mesma cadeia e mudam somente a evidência: captura de `/dev/kmsg` para o armazenamento privado do app, `pstore`/`last_kmsg` e o motivo do último reboot lido do bootloader sem root (ver `docs/ROOT_ENGINE.md`). A `hzh4.10` corrige o leitor da `hzh4.9`, que ficava atrás da ponta viva do buffer por causa dos `sync` no laço.

## Componentes

| Componente | Responsabilidade |
| --- | --- |
| `OneClickRootPage.tsx` | consentimento, alvo, Manager, log e estados root-only/cleanup-only/completo |
| `RootTarget.java` | identidade exata e Manager `me.weishu.kernelsu` 32601 |
| `RootEnginePlugin.java` | foreground, uma tentativa, ordem das fases e resultado |
| `exp_hzh4.c` | DirtyFrag, preflight nativo, readback, trigger e gate/restauração |
| `libbase_hzh4.S` | estágio de 1.168 bytes, loader confiável e `execve` para fora de `libbase` |
| `ExploitRunner.java` | staging pré-root, FIFO, identidade UID 0, gates `df_self` e evidência KernelSU |
| `hzh4-root-daemon.sh` | daemon externo com FIFO, readiness e execução sequencial |
| `AttemptJournal.java` | log privado e fase recuperável por `boot_id` |
| `deploy.sh` | cópia fail-closed dos assets após root e cleanup |
| `hzh4-ksu-load.sh` | LKM, mounts/services e `debug info` síncronos |

## Ordem de segurança

1. O nativo repete modelo, dispositivo, firmware, Android/API, patch e kernel antes de `patch_ko()`.
2. O staging de `libbase` precisa corresponder aos offsets e bytes esperados. O backup original é obrigatório. Crash_dump, vendor e libbase alimentam o mesmo medidor; qualquer divergência de primeira rodada bloqueia a armação, mesmo se uma retry limpar o alvo. O trampoline permanece desarmado no settling.
3. O Java posiciona `hzh4-root-daemon.sh` no armazenamento device-protected **antes** de `nativeRunAll`. O trigger é liberado uma única vez pelo `TriggerGate`.
4. Após o `wait4` do loader `/vendor/bin/insmod`, o worker cria `/dev/dfEX` e faz `execve("/system/bin/sh", [sh, script, NULL], NULL)`. O estágio não contém socket, `sh -c`, loop de comandos ou publicação de `dfm0`.
5. O script cria `/dev/dfFC`, abre um descriptor read-write, publica `/dev/dfFR` com `READY=1` e só depois cria `/dev/dfm0`. Marcadores e exec não comprovam root.
6. O primeiro comando pelo FIFO precisa concluir com `id -u` exatamente `0` e um `dfROOTED` novo. `prepareRootRestoration` então interrompe o tráfego com `join()` e chama `nativeMarkRootServiceExternal()` sem executar qualquer outro comando root.
7. Se existir `df`, `dfEX` ou `dfm0`, o nativo exige esse gate antes de qualquer restauração. Assim, worker bloqueado antes do exec, exec parcial/falho, timeout e perda de foreground mantêm `libbase` intacta quando não há prova externa. Com a prova presente, `closeWindow` é chamado imediatamente; a restauração usa `patch_checked`, com trampoline/readback, quiescência desarmada e estágio/readback.
8. Depois de cleanup rc 0, uma nova identidade UID 0 é obrigatória. Somente então `verifyRootEnvironment` recupera linhas `dfs:` para diagnóstico e exige SELinux `0`, swappiness `0` e `/dev/dfWB`, com checkpoints separados. Nenhum desses comandos pode permanecer na janela do hook.
9. Depois dos gates pós-cleanup, os assets e o loader HZH4 podem ser chamados. Falha nos gates bloqueia KernelSU sem apagar as provas de UID 0 e restauração.

## KernelSU pós-root

O `kko` específico HZH4 é copiado para `/dev/k.ko` e carregado com `nokprobe=1 allow_shell=1 nopolicy=1 dpolicy_inject=1`. Um módulo `kernelsu` pré-existente faz o loader abortar; ele não é adotado como se fosse conhecido.

Após o `insmod`, a presença em `/proc/modules` é somente preliminar. O loader exige:

- rc zero do `insmod`, `mrun mounts` e `mrun services`;
- nenhum `FAIL` ou `WARNING` nos logs de mounts/services;
- `/system_ext/bin/ksud debug info`, evitando execução direta do binário em `/data` sob DEFEX;
- `version: 32601`, `uapi_version: 2` e `lkm: true` em linhas exatas;
- `DFKSU_RC=0` novo, lido novamente pelo Java;
- outro round trip `id -u = 0` posterior à carga.

Somente esse conjunto altera `RootSession.kernelSuConfirmed`. Falha posterior não apaga a evidência de root anterior: o journal usa `root-only` quando o cleanup não foi confirmado e `cleanup-only` quando root+cleanup existem sem KernelSU. A UI não pinta esses estados como sucesso completo.

## Empacotamento

O CMake produz apenas `libexp_hzh4.so`. O executor incorpora somente `dirtyfrag-android16-5.4.ko` e `splicehelper`; imagens de outros kernels não são incluídas. O `kko` e os binários/scripts de suporte ficam em assets com hashes verificados.

`build_hzh4_port.py --check` reproduz as duas derivações por `vermagic`; `verify_s21_engine.py` confere hashes, constantes 32601/UAPI 2, ordem das provas, exec direto, ausência do caminho de socket/SIGSTOP/SIGKILL, alvo Android 16 e isolamento do build.

## Limite da evidência

A `hzh4.6` comprovou readbacks limpos, `dfEX`, exec direto, FIFO/readiness, UID 0 e `java_root_service_external`, mas travou em tela azul com último checkpoint `java_dfself_selinux`, antes do cleanup, e exigiu reset manual `MP/PINRESET`. **Não repita essa build nem as anteriores.** O KP anterior `Attempted to kill init` não pertence a esse horário e não é apresentado como causa da hzh4.6. A `hzh4.7` removeu os comandos de ambiente da janela do hook, mas o teste físico terminou em reboot antes da quiescência; a `hzh4.8` também reiniciou antes do núcleo KernelSU e do cleanup. Nenhuma ordem comprovou estabilidade, LKM, mounts ou Manager em hardware.
