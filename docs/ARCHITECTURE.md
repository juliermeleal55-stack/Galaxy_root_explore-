# Arquitetura ativa — HZH4 V12

A revisão `0.3.12-hzh4.6` contém somente o executor experimental para **SM-G990E/r9s, Android 16/API 36, patch 2026-08-05, G990EXXSOHZH4 e kernel 5.4.242-32179049-abG990EXXSOHZH4**. Não há compatibilidade aproximada nem sucesso simulado. Os gates estritos e o diagnóstico adicional ainda não foram validados fisicamente.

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
6. O primeiro comando pelo FIFO precisa concluir com `id -u` exatamente `0` e um `dfROOTED` novo. Só então o Java interrompe o tráfego com `join()` e chama `nativeMarkRootServiceExternal()`.
7. Se existir `df`, `dfEX` ou `dfm0`, o nativo exige esse gate antes de qualquer restauração. Assim, worker bloqueado antes do exec, exec parcial/falho, timeout e perda de foreground mantêm `libbase` intacta quando não há prova externa.
8. O Java recupera linhas `dfs:` do `dmesg` apenas para diagnóstico e grava checkpoints separados. SELinux `0`, swappiness `0` e `/dev/dfWB` continuam obrigatórios pelo FIFO. Falha nesses gates bloqueia KernelSU sem apagar a prova UID 0. A restauração usa `patch_checked`, com trampoline/readback, quiescência desarmada e estágio/readback.
9. Depois de cleanup rc 0, uma nova identidade UID 0 é obrigatória. Só então os assets e o loader HZH4 podem ser chamados.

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

A `hzh4.4` reiniciou antes do FIFO externo. A `hzh4.5` comprovou `dfEX`, exec direto, FIFO/readiness, UID 0 e `java_root_service_external`, mas reiniciou após o primeiro gate `dfWB`, com saída vazia; SELinux/swappiness, cleanup e KernelSU não foram concluídos. **Não repita essas builds.** O HZH4 possui `zram0` e os arquivos de writeback exigidos, portanto a ausência do marcador não é explicada por caminho inexistente. A `hzh4.6` torna a divergência fail-closed e captura `dfs:` para investigar a etapa interna, sem estabelecer a causa dos reboots nem comprovar cleanup, LKM, mounts ou Manager em hardware.
