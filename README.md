# Galaxy Root Explore

App Android de **um clique para root temporário autorizado**, com uma única tela, dados do aparelho, log nativo e links dos projetos. Sem dock, Boot Lab, diagnóstico ou páginas internas na interface 0.3.

> **Estado:** v0.3 em desenvolvimento. A última release publicada continua sendo v0.2. O executor integrado ainda **não suporta HZH4/Android 16**; não há APK v0.3 publicado como se suportasse.

## Uso

Em um firmware compatível, instale o APK e o KernelSU Manager 32601 do port S21, mantenha o app aberto e toque em **Obter root temporário**. O próprio clique confirma a autorização e os riscos exibidos na tela. Não há autoboot nem execução oculta.

A tela contém somente:

- botão principal de root;
- modelo, Android, firmware, kernel e gerenciador detectados;
- output real da cadeia;
- links externos para DFRoot, DFRoot S21 e Root My Galaxy.

## Compatibilidade do executor atual

| Campo | Alvo executável |
| --- | --- |
| Modelo / dispositivo | `SM-G990E` / `r9s` |
| Firmware | `G990EXXSIGYI3` |
| Kernel | `5.4.242-30976065-abG990EXXSIGYI3` |
| Android | 15 / API 35 |
| ABI | `arm64-v8a` |
| Gerenciador | `me.weishu.kernelsu`, versionCode `32601` |
| Evidência | Relato comunitário; sem validação física do projeto |

**O aparelho do usuário foi confirmado como HZH4/Android 16 e permanece bloqueado.** Os módulos disponíveis têm `vermagic` de outro kernel. Não há fallback aproximado nem opção para forçar o perfil.

A pesquisa HZH4, incluindo o port `dfroot-s21fe` atualmente indisponível, está em [docs/HZH4_RESEARCH.md](docs/HZH4_RESEARCH.md).

## Riscos e recuperação

A cadeia compatível executa DirtyFrag real e pode causar panic, reboot, encerramento de apps e perda de dados. Faça backup e use somente no próprio aparelho ou com autorização explícita.

- Não grava `boot`, `AP` ou `vbmeta` e não desbloqueia o bootloader.
- Root e KernelSU saem no reboot.
- SELinux pode permanecer permissivo até o reboot.
- Arquivos de suporte em `/data/adb` podem permanecer; a cadeia não é somente RAM.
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
npm run verify:engine
npx cap sync android
cd android
./gradlew testDebugUnitTest assembleDebug
```

A suíte contém 29 testes TypeScript, 6 testes Python e 8 testes JVM. A CI instala um SDK isolado, compila o native engine e só publica release em commit marcado `[release]`. O build nativo passou na run [40156265618](https://github.com/juliermeleal55-stack/Galaxy_root_explore-/actions/runs/40156265618), mas isso não valida root em hardware nem adiciona HZH4.

## Estrutura ativa

```text
src/App.tsx                       somente a tela de um clique
src/pages/OneClickRootPage.tsx    botão, preflight, status e log
src/minimal.css                   interface escura esverdeada
src/plugins/rootEngine.ts         contrato TypeScript do plugin
android/app/src/main/java/
  br/org/galaxyrootexplore/        preflight e controller Capacitor
  df/root/                         integração adaptada do runner S21
third_party/dfroot-s21/            fonte upstream fixado por submodule
scripts/verify_s21_engine.py       proveniência, hashes e política
```

Código experimental de diagnóstico/Boot Lab de versões anteriores pode permanecer no repositório, mas não é incluído na interface ativa.

## Licença e uso autorizado

A integração derivada de DFRoot/KernelSU é distribuída sob **GPL-2.0**; consulte `LICENSE`, `NOTICE` e o submodule. Use somente em aparelhos próprios ou com autorização explícita. O projeto não oferece garantia de sucesso nem de recuperação.
