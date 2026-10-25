# Galaxy Root Explore

App Android de **um clique para tentar root temporário autorizado**, com uma única tela, dados do aparelho, log nativo e links dos projetos. Sem dock, Boot Lab, diagnóstico ou páginas internas na interface 0.3.

> **Estado HZH4:** v0.3 contém um port **experimental derivado**, ainda sem root físico validado. Ele permite uma tentativa real no alvo exato; não é uma promessa de root nem de segurança. O log recuperado da 0.3.4 terminou em `native_stray_check`, antes do daemon e do KernelSU. A 0.3.5 controla o tráfego que pode disparar o hook antecipadamente e registra o carregamento durante a espera; ainda não declara que o reinício foi corrigido.

## Uso

No firmware exato, instale o APK e o KernelSU Manager 32601 do port S21, mantenha o app aberto e toque em **Obter root temporário**. O clique confirma a autorização e os riscos exibidos. Não há autoboot nem execução oculta.

A tela contém somente:

- botão principal de root;
- modelo, Android, firmware, kernel e gerenciador detectados;
- identificação do port HZH4 experimental;
- output real da cadeia;
- links externos para DFRoot, DFRoot S21 e Root My Galaxy.

## Compatibilidade do executor

| Campo | Alvo executável |
| --- | --- |
| Modelo / dispositivo | `SM-G990E` / `r9s` |
| Firmware | `G990EXXSOHZH4` |
| Kernel | `5.4.242-32179049-abG990EXXSOHZH4` |
| Android | 16 / API 36 |
| ABI | `arm64-v8a` |
| Gerenciador | `me.weishu.kernelsu`, versionCode `32601` |
| Evidência | Derivação auditável e tentativa física com reboot; **nenhum root validado** |

GYI3/Android 15, outros kernels, SM-G990B/r9q e demais modelos são bloqueados. Não há fallback aproximado nem opção para forçar o perfil.

## O que foi adaptado para HZH4

O port reutiliza a cadeia `kurtulusakyuz/dfroot-s21` no commit `5770730529430497d964dba91591df279e994c81`:

- os dois módulos 5.4 têm `__versions` vazio e recebem somente o `vermagic` HZH4, sem mudança de tamanho ou de qualquer byte fora dessa string;
- o bootstrap mantém a resolução de símbolos em runtime;
- o seletor nativo exige Android 16/5.4 e rejeita fallback de outra versão do Android;
- o alvo FLAC de 106.120 bytes é conferido contra o inventário da imagem HZH4 exata e por leitura nativa via `crash_dump`;
- hashes e reprodução da derivação são obrigatórios na CI;
- o kernel HZH4 exato foi lido em modo somente pesquisa: 5/5 imports do bootstrap e 139/139 do KernelSU estão presentes no inventário recuperado.

**Vermagic e presença de símbolos não comprovam ABI, layouts, CFI, DEFEX, RKP ou SELinux.** O módulo ainda pode falhar ou causar panic mesmo sem imports ausentes. Consulte [docs/HZH4_RESEARCH.md](docs/HZH4_RESEARCH.md) e o [inventário textual](docs/HZH4_KERNEL_INVENTORY.md).

## Riscos e recuperação

A cadeia executa DirtyFrag real e pode causar panic, reboot, encerramento de apps e perda de dados. Faça backup e use somente no próprio aparelho ou com autorização explícita.

- Não grava `boot`, `AP` ou `vbmeta` e não desbloqueia o bootloader.
- Root e KernelSU devem sair no reboot.
- SELinux pode permanecer permissivo até o reboot.
- Arquivos de suporte em `/data/adb` podem permanecer; a cadeia não é estritamente somente RAM.
- Uma tentativa consumida sem sessão ativa exige reboot antes de outra.

## Build e validação

Requisitos: Node.js 22.12+, JDK 21, Android SDK 36, NDK `27.2.12479018` e CMake 3.22.1.

```bash
git clone --recurse-submodules <repo>
cd Galaxy_root_explore-
npm install
npm test
npm run build
python3 -m unittest discover -s scripts -p '*_test.py'
python3 scripts/build_hzh4_port.py --check
npm run verify:engine
npx cap sync android
cd android
./gradlew testDebugUnitTest assembleDebug
```

A CI instala um SDK isolado, compila o native engine e publica release em commit marcado `[release]`. Compilação e testes não validam root em hardware.

## Estrutura ativa

```text
src/App.tsx                       somente a tela de um clique
src/pages/OneClickRootPage.tsx    botão, preflight, status e log
src/minimal.css                   interface escura esverdeada
src/plugins/rootEngine.ts         contrato TypeScript do plugin
android/app/src/main/jni/         engine nativo local e KO HZH4 derivado
android/app/src/main/java/
  br/org/galaxyrootexplore/        preflight e controller Capacitor
  df/root/                         integração adaptada do runner S21
third_party/dfroot-s21/            fonte upstream fixado por submodule
scripts/build_hzh4_port.py         derivação reproduzível dos módulos
scripts/verify_s21_engine.py       proveniência, hashes e política
```

Código experimental de diagnóstico/Boot Lab de versões anteriores pode permanecer no repositório, mas não é incluído na interface ativa.

## Licença e uso autorizado

A integração derivada de DFRoot/KernelSU é distribuída sob **GPL-2.0**; consulte `LICENSE`, `NOTICE` e o submodule. Use somente em aparelhos próprios ou com autorização explícita. O projeto não oferece garantia de sucesso nem de recuperação.
