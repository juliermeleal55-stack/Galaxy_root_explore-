# Galaxy Root Explore — S21 FE HZH4 V12

`0.3.12-hzh4.8` · `versionCode 23` · **experimental; núcleo KernelSU antes do cleanup, ainda sem validação física**

> **Aviso:** esta revisão executa uma cadeia real de exploração de kernel. Pode causar panic, travamento, tela azul, reboot, encerramento de apps e perda de dados. A `hzh4.7` comprovou UID 0 e restaurou o trampoline, mas reiniciou antes de `native_restore_quiesced`, sem cleanup completo ou KernelSU. **Não repita essa build nem as anteriores.** A `hzh4.8` tenta comprovar somente o núcleo KernelSU antes do cleanup, mantém a restauração obrigatória e ainda não comprova correção do reboot.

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
5. Posiciona o daemon e todos os assets KernelSU em armazenamento privado antes do trigger. Depois do loader confiável, o worker cria `/dev/dfEX` e executa `execve("/system/bin/sh", ...)`; não há socket nem loop residente em `libbase`.
6. O daemon cria `/dev/dfFC`, publica readiness exato e só então cria `/dev/dfm0`. O primeiro root exige round trip, `id -u` exatamente `0` e `dfROOTED` novo. Em seguida, SELinux `0`, swappiness `0` e `/dev/dfWB` são verificados pelo FIFO; `dmesg` fica fora dessa janela.
7. O gate `native_post_root_busy` é armado antes da prova externa. Deploy, `insmod`, `debug info` 32601/UAPI 2/LKM e outro UID 0 comprovam somente o **núcleo KernelSU** antes do cleanup; mounts/services não executam nessa etapa. Timeout com essa etapa ativa mantém `libbase` intacta e falha fechado.
8. O Java limpa o gate ocupado e fecha a janela. Cleanup continua obrigatório: trampoline/estágio são restaurados com readback e outro UID 0 é exigido. Os mesmos gates de ambiente são repetidos após núcleo+cleanup.
9. Somente então `mrun mounts/services` executa, seguido de novo `debug info`, `DFKSU_RC=0` e UID 0 final. O diagnóstico `dfs:` é recuperado por último e não substitui nenhum gate.
10. Resultados parciais distinguem root-only, cleanup-only, `ksu-no-cleanup` e `ksu-core-only`; sucesso completo exige root, cleanup e KernelSU final.

`/proc/modules` é apenas um sinal preliminar. Nenhum marcador, fase, pacote instalado ou arquivo em `/data` ativa sozinho o estado de sucesso.

## Resultados possíveis

- **Falha antes do root:** nenhum root é declarado; a fase persistida ajuda a localizar um reboot.
- **Root-only:** UID 0 foi confirmado, mas cleanup e núcleo KernelSU não foram confirmados.
- **Cleanup-only:** UID 0 e cleanup foram confirmados, mas o núcleo KernelSU não foi confirmado.
- **`ksu-no-cleanup`:** núcleo KernelSU e UID 0 foram confirmados, mas a restauração não foi; não é sucesso completo.
- **`ksu-core-only`:** núcleo KernelSU e cleanup foram confirmados, mas mounts/services ou as provas finais falharam.
- **Root + KernelSU completo:** identidades UID 0, gates, cleanup, mounts/services e a tupla final 32601/UAPI 2/LKM foram confirmados no processo.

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
- Em falha ou reboot, reabra o app e preserve o log privado antes de outra tentativa. Não repita a hzh4.7 nem as anteriores.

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
