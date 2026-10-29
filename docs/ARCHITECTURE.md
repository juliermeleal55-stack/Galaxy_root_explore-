# Arquitetura ativa — HZH4 V12

A revisão `0.3.12-hzh4.4` contém somente o executor experimental para **SM-G990E/r9s, Android 16/API 36, patch 2026-08-05, G990EXXSOHZH4 e kernel 5.4.242-32179049-abG990EXXSOHZH4**. Não há compatibilidade aproximada nem sucesso simulado. O novo ciclo de vida do worker ainda não foi validado fisicamente.

## Componentes

| Componente | Responsabilidade |
| --- | --- |
| `OneClickRootPage.tsx` | consentimento, alvo, Manager, log e estados root-only/cleanup-only/completo |
| `RootTarget.java` | identidade exata e Manager `me.weishu.kernelsu` 32601 |
| `RootEnginePlugin.java` | foreground, uma tentativa, ordem das fases e resultado |
| `exp_hzh4.c` | DirtyFrag, preflight nativo, readback, preparação/arm/trigger e restauração |
| `libbase_hzh4.S` | estágio compacto de 1.168 bytes e serviço root inline |
| `ExploitRunner.java` | socket/FIFO, identidade UID 0, parada/descarte do worker e evidência KernelSU |
| `hzh4-root-daemon.sh` | daemon independente com FIFO, readiness e execução sequencial |
| `AttemptJournal.java` | log privado e fase recuperável por `boot_id` |
| `deploy.sh` | cópia fail-closed dos assets após root |
| `hzh4-ksu-load.sh` | LKM, mounts/services e `debug info` síncronos |

## Ordem de segurança

1. O nativo repete modelo, dispositivo, firmware, Android/API, patch e kernel antes de `patch_ko()`.
2. O staging de `libbase` precisa corresponder aos offsets e bytes esperados. O backup original é obrigatório.
3. O trampoline permanece desarmado no settling. O trigger é liberado uma única vez pelo `TriggerGate`.
4. `dfm0` e `/dev/.sud` abrem somente a janela de verificação; não comprovam root.
5. `id -u` precisa concluir com saída exatamente `0` e um `dfROOTED` novo.
6. Um daemon `/system/bin/sh` independente recebe comandos por FIFO e repete a prova UID 0. A thread de propriedades recebe `join()`; o PID do worker é lido por `LocalSocket.getPeerCredentials()`, recebe SIGSTOP e precisa aparecer como `T` no procfs.
7. O gate nativo de worker parado ocorre antes de qualquer restauração; sem ele, `libbase` permanece intacta. Depois o trampoline é restaurado/verificado, seguido de quiescência desarmada e restauração do estágio. O futuro nativo precisa terminar com rc 0; depois o worker recebe SIGKILL, `/proc/<pid>` precisa desaparecer e só então os assets/loader HZH4 são chamados.

## KernelSU pós-root

O `kko` específico HZH4 é copiado para `/dev/k.ko` e carregado com `nokprobe=1 allow_shell=1 nopolicy=1 dpolicy_inject=1`. Um módulo `kernelsu` pré-existente faz o loader abortar; ele não é adotado como se fosse conhecido.

Após o `insmod`, a presença em `/proc/modules` é somente preliminar. O loader exige:

- rc zero do `insmod`, `mrun mounts` e `mrun services`;
- nenhum `FAIL` ou `WARNING` nos logs de mounts/services;
- `/system_ext/bin/ksud debug info`, evitando execução direta do binário em `/data` sob DEFEX;
- `version: 32601`, `uapi_version: 2` e `lkm: true` em linhas exatas;
- `DFKSU_RC=0` novo, lido novamente pelo Java;
- segundo round trip `id -u = 0`.

Somente esse conjunto altera `RootSession.kernelSuConfirmed`. Falha posterior não apaga a evidência de root anterior: o journal usa `root-only` quando o cleanup não foi confirmado e `cleanup-only` quando root+cleanup existem sem KernelSU. A UI não pinta esses estados como sucesso completo.

## Empacotamento

O CMake produz apenas `libexp_hzh4.so`. O executor incorpora somente `dirtyfrag-android16-5.4.ko` e `splicehelper`; imagens de outros kernels não são incluídas. O `kko` e os binários/scripts de suporte ficam em assets com hashes verificados.

`build_hzh4_port.py --check` reproduz as duas derivações por `vermagic`; `verify_s21_engine.py` confere hashes, constantes 32601/UAPI 2, ordem das provas, alvo Android 16 e isolamento do build.

## Limite da evidência

A `hzh4.2` comprovou fisicamente o trigger, o daemon e o primeiro UID 0, mas reiniciou na entrada da restauração. A `hzh4.3` comprovou UID 0 e o trampoline restaurado/verificado, mas reiniciou antes de `native_restore_quiesced`; não a repita. A `hzh4.4` corrige o defeito de o worker executar o estágio durante sua restauração, porém isso não é causa comprovada do reboot anterior. FIFO, SIGSTOP, cleanup completo, LKM, mounts, identidade pós-carga e Manager permanecem sem evidência física.
