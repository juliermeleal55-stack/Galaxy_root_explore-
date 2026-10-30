# Galaxy Root Explore — S21 FE HZH4 V12

`0.3.13-hzh4.9` · `versionCode 23` · **revisão instrumentada; a cadeia continua a hzh4.7 reprovada, não é uma correção**

> **Aviso — NÃO REPITA AS BUILDS TESTADAS:** esta revisão executa uma cadeia real de exploração de kernel e pode causar panic, travamento, tela azul, reboot, encerramento de apps e perda de dados. A `hzh4.6` travou em tela azul após UID 0 e exigiu reset manual. A `hzh4.7` chegou a UID 0 e `native_restore_trampoline_verified`, mas reiniciou antes de `native_restore_quiesced`, sem cleanup completo ou KernelSU. A `hzh4.8` chegou a UID 0 e SELinux `0`, mas reiniciou com último checkpoint `java_dfself_swappiness`, sem `insmod`, mounts, KernelSU ou cleanup. **A `hzh4.9` mantém essa mesma cadeia, sem mudar offsets, payloads, ordem ou critérios, e acrescenta apenas a captura do log do kernel. Isso não revalida a `hzh4.7`, não é uma correção e não deve ser repetida como tentativa de sucesso.**

## O que muda na hzh4.9

A `hzh4.9` **não altera o exploit**: offsets, estágio de 1.168 bytes, `df_self`, alvo vendor, ordem trigger→root→restauração→gates→KernelSU e critérios de prova são exatamente os da `hzh4.7` que reiniciou fisicamente. Sete revisões falharam depois do UID 0 e nenhuma deixou o registro do kernel, porque um panic para as outras CPUs antes do reboot e o `dumpstate` recuperado só continha o bootloader.

Esta revisão acrescenta apenas evidência:

- no primeiro canal root, um script somente-leitura lê `/dev/kmsg` (fallback `dmesg -w`) e anexa cada linha em `k9.log` no armazenamento device-protected do app, com `sync` periódico e imediato em linhas de panic/BUG/AVC;
- cada checkpoint Java grava `@app <epoch_ms> <fase>` no mesmo arquivo, e o gravador registra `@recorder start epoch=... uptime=...`, permitindo alinhar o relógio do kernel e o do app;
- o gravador importa `pstore`/`ramoops`/`/proc/last_kmsg` quando acessíveis — o único buffer que sobrevive a um panic;
- o app tenta ler `pstore`/`last_kmsg` **sem root** na abertura e mostra o resultado em “Evidência do kernel”;
- o journal, a tentativa única por boot e o fail-closed permanecem iguais.

A hipótese da revisão é simples: sem a última mensagem do kernel, qualquer mudança de offset ou de ordem é chute. A `hzh4.4` já reiniciou logo após o UID 0 sem restauração, o que enfraquece “é o cleanup” como explicação única.

## Alvo único

| Campo | Valor exigido |
| --- | --- |
| Aparelho | Galaxy S21 FE 5G Exynos |
| Modelo / dispositivo | `SM-G990E` / `r9s` |
| SoC / ABI | Exynos 2100 / `arm64-v8a` |
| Android | **16 / API 36** |
| Patch de segurança | `2026-08-05` |
| Firmware incremental | `G990EXXSOHZH4` |
| Kernel | `5.4.242-32179049-abG990EXXSOHZH4` |
| KernelSU Manager | `me.weishu.kernelsu`, versionCode `32601` |

Outros modelos, variantes Snapdragon, firmwares e kernels ficam bloqueados. Não existe fallback por semelhança nem opção para forçar o perfil.

Instale o [KernelSU Manager 32601 do port S21](https://github.com/kurtulusakyuz/dfroot-s21/releases/tag/o1s-HZC2-v3) antes de iniciar. O app verifica o versionCode; a simples instalação do Manager não é evidência de root nem de KernelSU ativo.

## O que a V12 faz

1. Repete os gates exatos em Java e no nativo antes da primeira escrita.
2. Usa somente o `df_self` Android 16/5.4 derivado para HZH4 e o alvo vendor fixo `/vendor/lib64/libstagefright_flacdec.so`, com leitura de capacidade e readback obrigatório.
3. Prepara um estágio de **1.168 bytes** em `/system/lib64/libbase.so`: hook `android::base::StringPrintf` em `0x17e20`, staging em `0x2bb60` e primeira instrução `0xd104c3ff`.
4. Inclui crash_dump, vendor e libbase no mesmo medidor de primeira rodada e bloqueia a armação diante de **qualquer** divergência. Uma rodada posterior limpa comprova o alvo final, não a ausência de efeitos colaterais da escrita anterior. O trampoline permanece desarmado no settling e a tentativa é única por boot.
5. Posiciona o script antes do trigger. Depois do loader confiável, o próprio worker cria `/dev/dfEX` e executa `execve("/system/bin/sh", ...)` com esse script; não há socket, lançamento em background nem loop de comandos residente em `libbase`.
6. O daemon cria `/dev/dfFC`, mantém um descritor read-write, publica readiness exato e só então cria `/dev/dfm0`. O primeiro root exige round trip, `id -u` exatamente `0` e `dfROOTED` novo por esse FIFO externo.
7. Imediatamente após o primeiro UID 0, o Java interrompe o tráfego com `join()` e libera o gate de serviço externo. Nenhum comando `dmesg` ou gate consome essa janela: o nativo restaura e verifica trampoline/estágio, e o Java repete UID 0 após cleanup rc 0. Desde qualquer marcador `df`, `dfEX` ou `dfm0`, a restauração continua bloqueada sem a prova externa.
8. Somente depois da restauração e da segunda identidade, o app recupera as linhas `dfs:` para diagnóstico e grava checkpoints antes de cada gate. SELinux `0`, swappiness `0` e `/dev/dfWB` continuam obrigatórios, nessa ordem; falha bloqueia KernelSU sem apagar as provas de UID 0 e cleanup.
9. Depois dos gates, o app remove evidências KSU antigas, implanta os assets com `DFKSU_DEPLOY_RC=0` e carrega o `kko` HZH4 com `nokprobe=1 allow_shell=1 nopolicy=1 dpolicy_inject=1`, seguido de `mrun mounts/services`.
10. Exige `debug info` com `version: 32601`, `uapi_version: 2` e `lkm: true`, além de `DFKSU_RC=0` e outra prova `id -u = 0` posterior à carga.
11. Em paralelo, e somente depois da prontidão do canal externo, inicia o gravador de evidências (`/dev/kmsg` → `k9.log`) e passa a registrar cada checkpoint no mesmo arquivo. Nenhum byte do exploit, offset ou ordem é alterado por esse passo.

`/proc/modules` é apenas um sinal preliminar. Nenhum marcador, fase, pacote instalado ou arquivo em `/data` ativa sozinho o estado de sucesso.

## Resultados possíveis

- **Falha antes do root:** nenhum root é declarado; a fase persistida ajuda a localizar um reboot.
- **Root-only:** UID 0 foi confirmado, mas a restauração não foi confirmada. A prova de root permanece no journal e o KernelSU não é iniciado.
- **Cleanup-only:** UID 0 e a restauração foram confirmados, mas o deploy, o LKM, os mounts, o `debug info` ou a segunda identidade falharam. A tela usa estado de atenção e informa **KernelSU não confirmado**.
- **Root + KernelSU:** as identidades UID 0 exigidas, a restauração e a tupla 32601/UAPI 2/LKM foram confirmados no processo.

Após morte/reinício do processo, marcadores antigos não reativam esses estados. Não repita a cadeia no mesmo boot.

## Origem e integridade dos módulos

O submódulo `third_party/dfroot-s21` está fixado em `5770730529430497d964dba91591df279e994c81`. `scripts/build_hzh4_port.py` aceita somente as fontes com hashes conhecidos e `__versions` vazio, substituindo apenas a string de `vermagic`, sem deslocar o ELF.

| Artefato | SHA-256 |
| --- | --- |
| `dirtyfrag-android16-5.4.ko` | `1394aa2cb914e4390fc21ebb76199a5bf60861f6464c52868297a2a294aaf4bd` |
| `kko` HZH4 | `3fdc5c2d9e3e06ea0911d4452e9741d63f9883cb2dd4dbf731e9563b86fec4ae` |

`ksud`, `su`, `ksudrain`, `ksuev`, `busybox`, `mrun.sh` e `ksudshim.sh` são byte-idênticos ao snapshot revisado e também têm hashes exigidos pela CI. O verificador confere no `kko` as constantes de versão 32601 e UAPI 2. O userspace `ksud` declara UAPI 4 e é usado **somente** no diagnóstico `debug info`, cuja leitura `GET_INFO` é comum; nenhum estágio dependente de UAPI do `ksud` é executado. Isso comprova origem/integridade, **não** imports, ABI ou funcionamento no kernel HZH4 físico.

## Limites e recuperação

- Não grava `boot`, `AP`, `vbmeta` nem desbloqueia o bootloader.
- Root e o LKM devem sair no reboot; SELinux pode permanecer permissivo até lá.
- `mrun` pode criar binds temporários e arquivos em `/data/adb`; portanto a cadeia não é estritamente somente em RAM.
- Compatibilidade de imports, CFI/PAC, RKP, DEFEX e SELinux no HZH4 continua sem validação física.
- Em falha ou reboot, reabra o app e preserve o log privado. Não repita a V11 nem as revisões V12 já testadas; o último checkpoint delimita a observação, mas não prova a causa do reboot.

## Build e verificação

Requisitos: Node 22, Java 21, Android SDK 36 e NDK `27.2.12479018`.

```bash
npm ci
npm test
npm run build
python3 -m unittest discover -s scripts -p '*_test.py'
python3 scripts/build_hzh4_port.py --check
npm run verify:engine
npx cap sync android
cd android && ./gradlew testDebugUnitTest assembleDebug
```

Arquivos principais:

```text
android/app/src/main/jni/exp_hzh4.c          executor nativo HZH4
android/app/src/main/jni/libbase_hzh4.S      estágio compacto com exec direto
android/app/src/main/assets/hzh4-root-daemon.sh daemon FIFO fora do estágio
android/app/src/main/assets/hzh4-ksu-load.sh loader pós-root com prova rigorosa
android/app/src/main/java/df/root/           transporte, evidência e journal
scripts/build_hzh4_port.py                   derivação vermagic-only
scripts/verify_s21_engine.py                 invariantes estáticas da V12
```

## Licença e créditos

Integração derivada de DFRoot/DFRoot S21/KernelSU sob GPL-2.0; veja `LICENSE`, `NOTICE` e o submódulo. Interface e crédito `By:Julier` preservados. Use somente em aparelho próprio ou com autorização explícita. O projeto não oferece garantia de sucesso ou recuperação.
