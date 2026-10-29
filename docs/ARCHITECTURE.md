# Arquitetura ativa — HZH4 V12

A revisão `0.3.12-hzh4.8` contém somente o executor experimental para **SM-G990E/r9s, Android 16/API 36, patch 2026-08-05, G990EXXSOHZH4 e kernel 5.4.242-32179049-abG990EXXSOHZH4**. Não há compatibilidade aproximada nem sucesso simulado. A ordem núcleo→cleanup→finalização e o busy gate ainda não foram validados fisicamente.

## Componentes

| Componente | Responsabilidade |
| --- | --- |
| `OneClickRootPage.tsx` | consentimento, alvo, Manager, log e estados parciais/completo |
| `RootTarget.java` | identidade exata e Manager `me.weishu.kernelsu` 32601 |
| `RootEnginePlugin.java` | foreground, uma tentativa, ordem das fases e resultado |
| `exp_hzh4.c` | DirtyFrag, preflight nativo, readback, trigger e gate/restauração |
| `libbase_hzh4.S` | estágio de 1.168 bytes, loader confiável e `execve` para fora de `libbase` |
| `ExploitRunner.java` | staging pré-root, FIFO, identidade UID 0, gates `df_self` e evidência KernelSU |
| `hzh4-root-daemon.sh` | daemon externo com FIFO, readiness e execução sequencial |
| `AttemptJournal.java` | log privado e fase recuperável por `boot_id` |
| `deploy.sh` | cópia fail-closed dos assets já preparados, antes do núcleo |
| `hzh4-ksu-load.sh` | modos `core` e `finish`, com evidências independentes |

## Ordem de segurança

1. O nativo repete modelo, dispositivo, firmware, Android/API, patch e kernel antes de `patch_ko()`.
2. O staging de `libbase` precisa corresponder aos offsets e bytes esperados. O backup original é obrigatório. Crash_dump, vendor e libbase alimentam o mesmo medidor; qualquer divergência de primeira rodada bloqueia a armação, mesmo se uma retry limpar o alvo. O trampoline permanece desarmado no settling.
3. O Java posiciona daemon e assets KernelSU no armazenamento device-protected **antes** de `nativeRunAll`. O trigger é liberado uma única vez pelo `TriggerGate`.
4. Após o `wait4` do loader `/vendor/bin/insmod`, o worker cria `/dev/dfEX` e faz `execve("/system/bin/sh", [sh, script, NULL], NULL)`. O estágio não contém socket, `sh -c`, loop de comandos ou publicação de `dfm0`.
5. O script cria `/dev/dfFC`, abre um descriptor read-write, publica `/dev/dfFR` com `READY=1` e só depois cria `/dev/dfm0`. Marcadores e exec não comprovam root.
6. O primeiro comando pelo FIFO precisa concluir com `id -u` exatamente `0` e um `dfROOTED` novo. `prepareRootRestoration` interrompe o tráfego, arma `native_post_root_busy` e só então publica a prova externa.
7. SELinux `0`, swappiness `0` e `/dev/dfWB` são verificados antes do núcleo. Deploy, `insmod`, freshness e `debug info` comprovam somente o núcleo; `dmesg` e mounts/services ficam fora dessa etapa.
8. Se existir `df`, `dfEX` ou `dfm0`, o nativo exige a prova externa antes de restaurar. Enquanto o busy gate estiver armado, timeout/erro retorna falha sem tocar em `libbase`, mesmo com a prova externa presente.
9. `closeWindow` limpa o busy gate e libera cleanup. Trampoline/estágio usam `patch_checked`; rc 0 e segundo UID 0 são obrigatórios. Os três gates de ambiente são repetidos antes da finalização.
10. Somente então mounts/services, `DFKSU_RC=0`, 32601/UAPI 2/LKM e UID 0 final podem produzir sucesso completo. O diagnóstico `dfs:` é recuperado por último.

## KernelSU pós-root

O `kko` específico HZH4 é copiado para `/dev/k.ko` e carregado com `nokprobe=1 allow_shell=1 nopolicy=1 dpolicy_inject=1`. Um módulo `kernelsu` pré-existente faz o loader abortar; ele não é adotado como se fosse conhecido.

Após o `insmod`, a presença em `/proc/modules` é somente preliminar. O modo `core` exige freshness, `/system_ext/bin/ksud debug info`, `version: 32601`, `uapi_version: 2`, `lkm: true`, `DFKSU_CORE_RC=0` e UID 0. Isso define apenas `kernelSuCoreConfirmed`.

Depois de cleanup e gates repetidos, o modo `finish` exige a evidência do núcleo, rc zero de `mrun mounts/services`, ausência de `FAIL`/`WARNING`, novo `debug info`, `DFKSU_RC=0` e UID 0 final. Somente esse conjunto define `kernelSuConfirmed`.

O journal separa `root-only`, `cleanup-only`, `ksu-no-cleanup`, `ksu-core-only` e `complete`. A UI não pinta estados parciais como sucesso completo.

## Empacotamento

O CMake produz apenas `libexp_hzh4.so`. O executor incorpora somente `dirtyfrag-android16-5.4.ko` e `splicehelper`; imagens de outros kernels não são incluídas. O `kko` e os binários/scripts de suporte ficam em assets com hashes verificados.

`build_hzh4_port.py --check` reproduz as duas derivações por `vermagic`; `verify_s21_engine.py` confere hashes, constantes 32601/UAPI 2, ordem das provas, exec direto, ausência do caminho de socket/SIGSTOP/SIGKILL, alvo Android 16 e isolamento do build.

## Limite da evidência

A `hzh4.7` comprovou UID 0 e `native_restore_trampoline_verified`, mas reiniciou antes de `native_restore_quiesced`, sem cleanup completo ou KernelSU. **Não repita essa build nem as anteriores.** A `hzh4.8` comprova estaticamente a nova ordem e o busy gate, mas ainda não comprova cleanup, estabilidade, LKM, mounts ou Manager em hardware.
