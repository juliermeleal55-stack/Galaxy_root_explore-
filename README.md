# Galaxy Root Explore — S24+ EZIF Test

App Android de **um clique para tentar root temporário autorizado**, com uma única tela, dados do aparelho, log nativo recuperável e links dos projetos. Esta é uma linha separada baseada na **0.3.3** (`26a0500`), sem a interface nova ou a rota de root do V11.

> **Estado experimental — teste físico reprovado:** `0.3.3-s24.1` foi testada no SM-S926B/EZIF e **falhou no patch #1 do DirtyFrag**, antes do root e do KernelSU. Compilação, hashes e testes não comprovam compatibilidade, root ou segurança; esta revisão não contém uma correção validada. O trabalho HZH4 anterior permanece separado e não é apresentado como corrigido por este build.

## Uso

No aparelho exato, instale o APK e o [KernelSU Manager Samsung 32687](https://github.com/diabl0w/KernelSU/releases/tag/samsung-v2.2), mantenha o app aberto e toque em **Obter root temporário**. O clique confirma a autorização e os riscos exibidos. Não há autoboot, Shizuku ou execução oculta.

A tela contém somente:

- botão principal de root;
- modelo, Android, firmware, kernel e gerenciador detectados;
- identificação do teste E2S/EZIF experimental;
- output real da cadeia, também salvo no armazenamento privado;
- links externos para DFRoot, DFRoot S21, KernelSU e Root My Galaxy;
- crédito `By:Julier`.

## Compatibilidade do executor

| Campo | Alvo executável |
| --- | --- |
| Modelo / dispositivo | `SM-S926B` / `e2s` / Galaxy S24+ |
| Firmware | `S926BXXUHEZIF` |
| KMI | `6.1.162-android14-11`; sufixo de `uname -r` permitido somente após `-` |
| Android | 17 / API 37 |
| ABI | `arm64-v8a` |
| Gerenciador | `me.weishu.kernelsu`, Samsung versionCode `32687` |
| Evidência | Teste físico em 25/10/2026: **falha no patch #1; nenhum root** |

SM-S921B, SM-S926U, outros S24, HZH4 e demais firmwares são bloqueados. Não há fallback aproximado nem opção para forçar o perfil.

### Resultado físico desta revisão

Em 25/10/2026, o teste no aparelho alvo chegou a `patched 1312 bytes` para `crash_dump64`, mas o readback não confirmou a escrita: `79/82 bad (round 4)`, seguido de `patch #1 failed: -1` e DirtyFrag `rc=3`.

A execução parou **antes** do patch #2, do `df_self`, do `libc++`, do deploy e de qualquer comando `ksud`/módulo KernelSU. Não houve `id -u = 0`, root parcial ou evidência de KernelSU ativo. Portanto, trocar Manager, `kko`, `vermagic` ou etapas posteriores não corrige esta falha.

Reinicie o aparelho antes de qualquer nova tentativa e preserve o log. Não apresente outra compilação da mesma cadeia como correção sem uma primitiva/abordagem realmente diferente e validada.

### Descoberta HZH4 V11 — staging inválido

A análise do reboot HZH4 confirmou que a V11 escolhia `0x0f6d80` para 1328 bytes de shellcode na `libc++.so`, exatamente o início de `.data.rel.ro`. O aparelho usa páginas de 4096 bytes, restavam somente 640 bytes de slack e não havia caverna executável suficiente. O parser agora rejeita colisões e exige padding/caverna nulos antes do primeiro patch; a tentativa insegura é bloqueada, **não convertida em root validado**. O build atual continua sendo S24/EZIF e não reativa o perfil HZH4. Detalhes: `docs/HZH4_RESEARCH.md`.

## Cadeia adaptada

A base reutiliza `kurtulusakyuz/dfroot-s21` no commit `5770730529430497d964dba91591df279e994c81`:

1. preflight Java e nativo confirma modelo, codinome, firmware, Android/API e KMI antes do primeiro patch;
2. o `df_self` `dirtyfrag-android14-6.1.ko` permanece byte-idêntico ao upstream, SHA-256 `c9e665cfeaf956cd805eb1973865e42d6ccc2e086991af24b37901a3473953ec`;
3. como o sufixo completo de `uname -r` não foi presumido, somente `.modinfo` é adaptado em uma cópia em memória para o release lido no aparelho; instruções, símbolos, relocamentos e outras seções não são alterados;
4. o alvo fixo `/vendor/lib64/libstagefright_flacdec.so` precisa demonstrar capacidade mínima e readback limpo via `crash_dump`; nenhum tamanho de inventário EZIF é inventado;
5. após daemon e `id -u = 0`, o par oficial KernelSU Samsung **32687/UAPI 5** é implantado: `ksud insmod /dev/k.ko allow_shell=1` carrega o módulo `android14-6.1` de forma síncrona, com o loader que resolve kallsyms;
6. `ksud debug info` precisa confirmar `version: 32687`, `uapi_version: 5` e `lkm: true`; depois o wrapper executa `install`, `post-fs-data`, `services` e `boot-completed`;
7. o wrapper precisa retornar `0`, e outra consulta real `id -u` precisa retornar exatamente `0` antes de o app reportar a conclusão.

O `kko` oficial correspondente é empacotado, mas nunca é carregado pelo `insmod` da plataforma. O antigo módulo HZH4, o `insmod` direto e os binários/scripts do userspace 32601 não participam desta cadeia. O loader do `ksud` resolve símbolos com kallsyms e só adapta `vermagic` após uma rejeição correspondente do kernel; isso não é prova de compatibilidade.

### Origem do KernelSU

A CI baixa `ksud-aarch64-linux-android` e `lkm-aarch64-android14-6.1_kernelsu.ko` diretamente de [`diabl0w/KernelSU samsung-v2.2`](https://github.com/diabl0w/KernelSU/releases/tag/samsung-v2.2), commit de tag `b38f4096f33632ad5871dc3fff0ec426e23c9358`, e exige:

- `ksud`: **6.434.880 bytes**, SHA-256 **`3934878b5d01ab9f1dfdadbbb67505c7524090de1574719308211b26f0988f72`**;
- módulo: **427.008 bytes**, SHA-256 **`658677147636d426bce5f6acffc7d12e4c45b2964e26265d4356569f100cd1c4`**.

Os dois artefatos baixados são ignorados pelo Git e não são substituídos por variantes de outro fork. O script instala o par atomicamente somente depois de validar ambos.

## Riscos e recuperação

A cadeia executa DirtyFrag real e pode causar panic, reboot, encerramento de apps e perda de dados. Faça backup e use somente no próprio aparelho ou com autorização explícita.

- A adaptação de `vermagic` **não comprova** imports, ABI, layouts, CFI, DEFEX, RKP ou SELinux.
- O kernel EZIF exato, seu `Module.symvers` e um inventário vendor completo não foram auditados.
- Não grava `boot`, `AP` ou `vbmeta` e não desbloqueia o bootloader.
- Root e KernelSU devem sair no reboot; SELinux pode permanecer permissivo até lá.
- Arquivos de suporte em `/data/adb` podem permanecer; a cadeia não é estritamente somente RAM.
- Uma tentativa consumida sem sessão ativa exige reboot antes de outra.
- Após falha ou reboot, reabra o app para recuperar o log privado antes de tentar novamente.

## Build e validação

Requisitos: Node.js 22.12+, JDK 21, Android SDK 36, NDK `27.2.12479018`, CMake 3.22.1 e compilador C no host para os testes do adaptador ELF.

```bash
git clone --recurse-submodules <repo>
cd Galaxy_root_explore-
npm ci
npm test
npm run build
python3 -m unittest discover -s scripts -p '*_test.py'
python3 scripts/fetch_e2s_ksu.py
npm run verify:engine
npx cap sync android
cd android
./gradlew testDebugUnitTest assembleDebug
```

A CI instala um SDK isolado, baixa e confere o par oficial `ksud`/`kko`, compila o engine nativo e publica um prerelease somente em commit marcado `[release]`. Compilação e testes não validam root em hardware.

## Estrutura ativa

```text
src/App.tsx                       somente a tela de um clique
src/pages/OneClickRootPage.tsx    botão, preflight, status e log
src/plugins/rootEngine.ts         contrato TypeScript do plugin
android/app/src/main/jni/         engine nativo e df_self original
android/app/src/main/java/
  br/org/galaxyrootexplore/        preflight, controller e log privado
  df/root/                         runner, vendor target e evidência root
third_party/dfroot-s21/            fonte upstream fixado por submodule
scripts/fetch_e2s_ksu.py          download oficial com tamanho/hash fixos
scripts/module_vermagic_test.py   testes do adaptador ELF no host
scripts/verify_e2s_engine.py      proveniência, hashes e política da cadeia
```

Código experimental de diagnóstico/Boot Lab de versões anteriores pode permanecer no repositório, mas não é incluído na interface ativa.

## Licença e uso autorizado

A integração derivada de DFRoot/KernelSU é distribuída sob **GPL-2.0**; consulte `LICENSE`, `NOTICE`, o submodule e as fontes dos projetos referenciados. Use somente em aparelhos próprios ou com autorização explícita. O projeto não oferece garantia de sucesso nem de recuperação.
