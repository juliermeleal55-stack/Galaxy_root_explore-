# Galaxy Root Explore

App Android de **um clique para tentar root temporário autorizado**, com uma única tela, dados do aparelho, log nativo e links dos projetos. Sem dock, Boot Lab, diagnóstico ou páginas internas na interface 0.3.

> **Estado HZH4:** v0.3.11 contém um port **experimental de root parcial**, ainda sem root físico validado. A V11 abandona a execução do `sud` privado do app: usa o `/vendor/bin/insmod` da Samsung para carregar o pequeno `df_self` e então mantém o serviço root inline no worker. A V7 falhou antes de `dfWB`/`dfr0`, a V8 reiniciou depois de `dfH` e a V10 não foi validada no aparelho; portanto esta arquitetura é uma tentativa controlada, não uma correção comprovada.

## Uso

No firmware exato, instale o APK, mantenha o app aberto e toque em **Obter root parcial**. O clique confirma a autorização e os riscos exibidos. A V11 não executa Shizuku nem KernelSU: a cadeia termina somente depois de uma identidade uid=0 real. `df_self` é apenas o pequeno segundo estágio de SELinux/zram, não KernelSU. Não há autoboot, overlay ou execução oculta.

A tela contém somente:

- botão principal de root parcial e estado de privilégio explícito;
- modelo, Android, firmware e kernel;
- identificação do port HZH4 experimental;
- output real da cadeia, com restauração após reboot;
- links externos para DFRoot, DFRoot S21 e Root My Galaxy;
- marca `By:Julier` ao final.

## Compatibilidade do executor

| Campo | Alvo executável |
| --- | --- |
| Modelo / dispositivo | `SM-G990E` / `r9s` |
| Firmware | `G990EXXSOHZH4` |
| Kernel | `5.4.242-32179049-abG990EXXSOHZH4` |
| Android | 16 / API 36 |
| ABI | `arm64-v8a` |
| Integrações | Somente root; Shizuku e KernelSU inativos na V11 |
| Evidência | Derivação auditável e tentativa física com reboot; **nenhum root validado** |

GYI3/Android 15, outros kernels, SM-G990B/r9q e demais modelos são bloqueados. Não há fallback aproximado nem opção para forçar o perfil.

## O que foi adaptado para HZH4

O port reutiliza a cadeia `kurtulusakyuz/dfroot-s21` no commit `5770730529430497d964dba91591df279e994c81`:

- os dois módulos 5.4 têm `__versions` vazio e recebem somente o `vermagic` HZH4, sem mudança de tamanho ou de qualquer byte fora dessa string;
- o bootstrap mantém a resolução de símbolos em runtime;
- o seletor nativo exige Android 16/5.4 e rejeita fallback de outra versão do Android;
- o alvo FLAC de 106.120 bytes é conferido contra o inventário da imagem HZH4 exata e por leitura nativa via `crash_dump`;
- hashes e reprodução da derivação são obrigatórios na CI;
- o kernel HZH4 exato foi lido em modo somente pesquisa: 5/5 imports do bootstrap e 139/139 do KernelSU estão presentes no inventário recuperado;
- na V11, o clone completo com `CLONE_CHILD_SETTID|CLONE_CHILD_CLEARTID|SIGCHLD` separa a memória do worker; um grandchild executa somente o `/vendor/bin/insmod` da Samsung com transição para `vendor_modprobe`;
- o caminho do alvo vendor verificado permanece no payload e é usado para carregar `df_self`; nenhum `sud`, `ksud` ou `kko` privado é staged pela cadeia ativa;
- depois de `dfr0`, o próprio worker faz `socket`/`bind`/`listen` e atende `/dev/.sud`; não há segundo `execve` para iniciar um daemon;
- `dfP0`, `dfC1`, `dfC2`, `dfG0`, `dfX0`, `dfE1`, `dfr0`/`dfr1`, `dfWB`, `dfSK`, `dfBT` e `dfLI` delimitam as etapas; em falha do `execve`, `dfws` recebe o `errno` negativo antes de `dfE1`;
- `dfm0` aparece somente depois de `listen`, mas ainda não prova root: o controlador exige o comando `id`, `id -u = 0` e `dfROOTED`; probes vazios não criam `dfROOTED`;
- `.org 1284`/`.org 1328` continuam impondo 1328 bytes; Shizuku e `loadKsu` não são chamados pela rota ativa.

**Vermagic e presença de símbolos não comprovam ABI, layouts, CFI, DEFEX, RKP ou SELinux.** A rota ainda pode falhar no clone, no `insmod`, dentro de `df_self`, no socket ou no shell. O módulo tenta tornar SELinux permissivo e fechar o writeback do zram, mas isso só é confirmado pelos marcadores e pelo estado real. Consulte [docs/HZH4_RESEARCH.md](docs/HZH4_RESEARCH.md) e o [inventário textual](docs/HZH4_KERNEL_INVENTORY.md).

## Riscos e recuperação

A cadeia executa DirtyFrag real e pode causar panic, reboot, encerramento de apps e perda de dados. Faça backup e use somente no próprio aparelho ou com autorização explícita.

- Não grava `boot`, `AP` ou `vbmeta` e não desbloqueia o bootloader.
- O daemon e o root parcial devem sair no reboot; os logs privados permanecem por solicitação do usuário.
- A V11 executa `df_self`, mas não executa Shizuku nem implanta KernelSU em `/data/adb`.
- SELinux/DEFEX podem impedir o `insmod`, o socket ou `id`; `dfP0`, `dfH`, `dfX0`, `dfr0` ou `dfm0` isolados não são root.
- `df_self` tenta desativar enforcement e novos writebacks de zram até o reboot; o resultado precisa ser verificado, não presumido.
- O cancelamento nativo bloqueia novos limites perigosos, mas não termina o worker inline depois que ele nasce; `nativeCloseWindow` restaura o hook, não oferece um kill privilegiado nem background validado.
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
