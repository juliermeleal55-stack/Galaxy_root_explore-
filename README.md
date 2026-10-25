# Galaxy Root Explore

APK de **root temporário autorizado para o Samsung Galaxy S21 FE 5G Exynos**, com interface Glass/dock, Payload Lab e preflight nativo fail-closed.

> **Atenção:** a versão 0.3.0 contém um executor DirtyFrag real. Ela pode causar kernel panic, reboot, encerramento de apps e perda de dados. Use somente em aparelho próprio ou com autorização explícita, com backup e recuperação disponíveis.

## Download

Pré-lançamento: [**v0.3.0-alpha.1 — S21 FE Temporary Root**](https://github.com/juliermeleal55-stack/Galaxy_root_explore-/releases/tag/v0.3.0-alpha.1).

O APK é debug, apenas **arm64-v8a**, e ainda não foi validado pelo projeto em um SM-G990E físico. Se a assinatura debug impedir uma atualização, desinstale a alpha anterior antes de instalar a nova.

## Suporte: somente um alvo exato

| Campo | Executor 0.3.0 |
| --- | --- |
| Modelo / dispositivo | `SM-G990E` / `r9s` |
| Firmware | `G990EXXSIGYI3` |
| Kernel | `5.4.242-30976065-abG990EXXSIGYI3` |
| Android | 15 / API 35 |
| ABI | `arm64-v8a` |
| Gerenciador | `me.weishu.kernelsu`, versionCode `32601` |
| Evidência | Relato comunitário; validação física do projeto pendente |

**HZH4/Android 16, outros kernels, SM-G990B/r9q e qualquer outro Galaxy ficam bloqueados.** Não existe fallback aproximado nem opção para forçar outro perfil.

A base é o [DFRoot for S21](https://github.com/kurtulusakyuz/dfroot-s21), derivado do [DFRoot](https://github.com/diabl0w/DFRoot). Um [relato de usuário](https://github.com/kurtulusakyuz/IonStack_S21/issues/3) documenta root temporário em um G990E/GYI3; a correção DEFEX posterior foi validada pelo autor em um G991B, não novamente no G990E. Isso é evidência comunitária, não garantia de funcionamento.

## Antes de iniciar

1. Faça backup e saiba como restaurar o firmware oficial.
2. Instale o **KernelSU Manager compatível** disponível na release [o1s-HZC2-v3](https://github.com/kurtulusakyuz/dfroot-s21/releases/tag/o1s-HZC2-v3). O app verifica o pacote e o versionCode; outro build pode ser recusado.
3. Instale o Galaxy Root Explore e abra **Root** na dock central.
4. Confira todos os itens do preflight. Se o firmware não for GYI3, não prossiga nem tente alterar os dados manualmente.
5. Marque o consentimento e toque em **Obter root temporário**.
6. Mantenha o app em primeiro plano e acompanhe o log até a confirmação de `uid=0`, KernelSU, montagens e serviços.
7. Abra o gerenciador para administrar permissões de root. Não repita a cadeia no mesmo boot.

O processo não baixa payloads, não executa no boot e não inicia em background. A tela fica ativa durante a cadeia por proteção; o root resultante permanece até o reboot.

## O que a cadeia faz

- valida o alvo novamente no plugin nativo;
- executa a cadeia DirtyFrag/page-cache derivada do port S21;
- verifica daemon e marcadores de root antes de continuar;
- executa `id` pelo daemon para registrar a identidade obtida;
- carrega o KernelSU e verifica `/proc/modules`;
- executa montagens/serviços do port e mostra o output nativo;
- restaura os patches temporários de bibliotecas ao final da janela.

### Efeitos e limites

- Não grava `boot`, `AP`, `vbmeta` nem desbloqueia o bootloader.
- O módulo e o acesso root são temporários; **reiniciar remove o root**.
- SELinux pode permanecer **permissivo** até o reboot.
- O engine pode encerrar processos em background para reduzir risco de OOM.
- Arquivos de suporte do KernelSU são gravados em `/data/adb` e podem permanecer após o reboot; portanto, a cadeia não é “somente RAM”.
- Não há promessa de Knox, Play Integrity, Zygisk ou compatibilidade universal.
- Uma tentativa consumida sem sessão ativa exige reboot antes de outra tentativa.

Consulte [docs/ROOT_ENGINE.md](docs/ROOT_ENGINE.md) antes de usar.

## Dock e Payload Lab

- **Aparelho:** diagnóstico nativo, ADB, manual e relatório local.
- **Payloads:** análise local de `boot.img` v0–v4 e inventário ADB autorizado.
- **Root:** executor GYI3, preflight, progresso e log.
- **Rotas:** DirtyFrag, Root My Galaxy/GhostLock e Magisk com limites explícitos.
- **Segurança:** preparação, escopo e recuperação.

O Boot Lab continua sendo análise estática; não é apresentado como VM nem como prova de vulnerabilidade.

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

A suíte contém 29 testes TypeScript, 6 testes Python e 8 testes JVM. `verify:engine` confere o commit upstream, cinco hashes críticos, os assets copiados e a ausência de autoboot. A CI instala o NDK/CMake e publica o APK somente depois de web, Python, JVM e `assembleDebug` passarem.

Se o npm 10 apresentar erro do Arborist, use `npx npm@12.2.1 install`; não use `--force`.

## Estrutura

```text
src/pages/RootPage.tsx             UI root-first e log
src/plugins/rootEngine.ts          contrato TypeScript do plugin
src/root.css                       shell, dock e interface Root
src/lib/boot/                      Payload Lab estático
android/app/src/main/java/
  br/org/galaxyrootexplore/         preflight e controller Capacitor
  df/root/                         integração adaptada do runner S21
android/app/src/main/assets/       artefatos revisados do port
third_party/dfroot-s21/            fonte upstream fixada por submodule
scripts/verify_s21_engine.py       proveniência, hashes e política
```

## Licença e uso autorizado

A integração derivada de DFRoot/KernelSU é distribuída sob **GPL-2.0**; consulte `LICENSE`, `NOTICE` e o submodule de código correspondente. BusyBox e demais créditos estão no `NOTICE`.

Use somente em aparelhos próprios ou com autorização explícita. Root e exploração de kernel podem causar perda de dados, bootloop, panic, alterações de Knox/garantia e exposição a outros riscos. O projeto não oferece garantia de sucesso nem de recuperação.
