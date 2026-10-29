# Engine HZH4 V12 — 0.3.12-hzh4.8

Executor exclusivo para **SM-G990E / r9s / G990EXXSOHZH4**, Android **16/API 36**, patch **2026-08-05** e kernel **`5.4.242-32179049-abG990EXXSOHZH4`**. A `hzh4.7` comprovou UID 0 e restauração do trampoline, mas reiniciou antes de `native_restore_quiesced`, sem cleanup completo ou KernelSU; não a repita. A `hzh4.8` muda a ordem pós-root, mas não comprova a causa nem a correção desse reboot.

## Gates e integridade

- modelo/dispositivo/ABI, Android, SDK, patch, firmware e release exatos;
- Manager `me.weishu.kernelsu` versionCode 32601;
- consentimento explícito, foreground e nenhuma tentativa anterior no boot;
- preflight nativo antes da primeira escrita e derivações/assets por hash.

O `df_self` tem SHA-256 `1394aa2cb914e4390fc21ebb76199a5bf60861f6464c52868297a2a294aaf4bd`. O hook usa `android::base::StringPrintf` em `0x17e20`, staging em `0x2bb60`, primeira instrução `0xd104c3ff` e estágio de 1.168 bytes. Esses valores não foram alterados na `hzh4.8`.

## Sequência pós-root da `hzh4.8`

1. **Pré-staging:** daemon e assets KernelSU são copiados para armazenamento privado antes do trigger.
2. **Root real:** o worker sai de `libbase` por `execve("/system/bin/sh", ...)`. O FIFO `/dev/dfFC` exige readiness, completion novo, `id -u` exatamente `0` e `dfROOTED` novo.
3. **Gates obrigatórios:** SELinux `0`, swappiness `0` e `/dev/dfWB` são verificados nessa ordem. `dmesg` não executa nessa janela.
4. **Núcleo KernelSU:** deploy já preparado, freshness, `insmod` do `kko`, sinal preliminar, `debug info` 32601/UAPI 2/LKM e outro UID 0. Não há mounts/services nessa etapa.
5. **Cleanup:** trampoline e estágio são restaurados com `patch_checked`; rc 0 e outro UID 0 são obrigatórios.
6. **Gates repetidos:** SELinux, swappiness e `dfWB` são verificados novamente após núcleo+cleanup.
7. **Finalização:** `mrun mounts/services`, `DFKSU_RC=0`, novo `debug info`, UID 0 final e só depois diagnóstico `dfs:`.

A justificativa estrutural é reduzir o trabalho restante com `libbase` modificada depois que o núcleo já foi comprovado, sem apagar a restauração. Isso é uma hipótese de engenharia a validar, não evidência de que a reordenação evita reboot.

## Janela fail-closed

`prepareRootRestoration()` interrompe o tráfego e arma `native_post_root_busy` **antes** de publicar a prova externa. Assim, timeout não pode observar handoff externo com o gate ocupado desarmado. Em `restore_hook()`, o estado ocupado retorna erro antes de qualquer escrita e registra `native_post_root_busy`.

O Java limpa esse estado somente em `closeWindow()`, depois que gates e núcleo terminaram ou falharam. O gate nativo antigo `df`/`dfEX`/`dfm0` continua impedindo restauração sem prova externa. Timeout durante deploy/`insmod`/`debug info`, portanto, mantém `libbase` intacta e produz estado parcial, nunca sucesso.

## Núcleo e finalização KernelSU

`hzh4-ksu-load.sh core` remove evidências antigas, exige `DFKSU_DEPLOY_RC=0`, rejeita LKM pré-existente e executa:

```sh
/vendor/bin/insmod /dev/k.ko nokprobe=1 allow_shell=1 nopolicy=1 dpolicy_inject=1
```

O núcleo grava `/dev/dfKsuCoreRc` e `/dev/dfKsuCoreInfo`; Java valida freshness, RC, UID 0 e a tupla 32601/UAPI 2/LKM. `hzh4-ksu-load.sh finish` exige essa evidência anterior, executa mounts/services e grava `/dev/dfKsuRc` e `/dev/dfKsuInfo`, sem segundo `insmod`.

O `kko` tem SHA-256 `3fdc5c2d9e3e06ea0911d4452e9741d63f9883cb2dd4dbf731e9563b86fec4ae`. `/proc/modules` é apenas sinal preliminar; pacote, fases e marcadores não comprovam root ou KernelSU isoladamente.

## Estados e journal

- `root-only`: UID 0 sem cleanup e sem núcleo confirmado;
- `cleanup-only`: UID 0+cleanup sem núcleo confirmado;
- `ksu-no-cleanup`: núcleo confirmado, restauração ausente;
- `ksu-core-only`: núcleo+cleanup confirmados, finalização incompleta;
- `complete`: root, cleanup, gates e KernelSU final confirmados;
- `failed`: nenhuma prova de UID 0;
- `running` em outro `boot_id`: tentativa interrompida, nunca sucesso restaurado.

## Verificação automatizada

`npm run verify:engine` exige hashes, layout do assembly, executor único, ordem root→gates→núcleo→cleanup→UID 0→gates→finalização, busy gate, freshness e parser estrito. A CI também monta JNI/AArch64, executa testes Android e compila o APK. Nada disso substitui validação física no aparelho exato.
