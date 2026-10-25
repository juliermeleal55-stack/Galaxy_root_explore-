# Galaxy Root Explore

Laboratório Android para **diagnóstico e pesquisa de compatibilidade de root autorizado em Samsung Galaxy**, começando pelo **Galaxy S21 FE 5G Exynos — SM-G990E / `r9s` / Exynos 2100**.

> **Status: fase 01 — diagnóstico.** Este incremento não executa exploit, não chama `su`, não carrega módulos de kernel, não desbloqueia bootloader e não grava partições. Nenhum método é apresentado como pronto para o S21 FE Exynos.

## Baixar o APK

O APK debug e seu SHA-256 estão publicados na release [**v0.1.0-alpha.1 — Diagnóstico**](https://github.com/juliermeleal55-stack/Galaxy_root_explore-/releases/tag/v0.1.0-alpha.1). É um pré-lançamento; instale somente em aparelho próprio ou autorizado.

## Por que este projeto existe

Root em Galaxy depende de mais do que o nome comercial do aparelho. Modelo, codinome, firmware, fingerprint e kernel precisam convergir. Em particular:

- **SM-G990E / `r9s`** é a variante Exynos e é o alvo inicial;
- **SM-G990B / `r9q`** é Snapdragon e não pode reutilizar um perfil Exynos;
- DFRoot/DirtyFrag é uma linha de pesquisa, não uma confirmação de suporte ao r9s;
- o catálogo upstream do Root My Galaxy/GhostLock consultado em **25/10/2026** não possui alvo SM-G990E/r9s;
- Magisk permanece uma rota manual condicionada ao desbloqueio oficial e ao firmware exato.

## Funcionalidades atuais

- Interface responsiva em português, compartilhada entre web e Android;
- leitura nativa de propriedades públicas de build e kernel no Android;
- coletor ADB somente leitura para uso a partir de um computador;
- preenchimento manual e importação de JSON;
- avaliação fail-closed das rotas DFRoot, Root My Galaxy e Magisk;
- separação explícita entre **pesquisa**, **rota manual**, **sem alvo** e **perfil verificado**;
- exportação local de relatório sem IMEI, serial ou identificadores únicos;
- 14 testes TypeScript e 3 testes Python para identidade, compatibilidade e privacidade.

## Executar a prévia web

Requisitos: **Node.js 22.12+** e npm atual.

```bash
npm install
npm run dev
```

Validação:

```bash
npm test
npm run build
```

> Se o npm 10 instalado no sistema apresentar erro do Arborist ao resolver as versões atuais do Vite/Vitest, use `npx npm@12.2.1 install`. Não é necessário `--force` ou `--legacy-peer-deps`.

## Coletar um aparelho via ADB

Requisitos: Android Platform Tools, um aparelho conectado e depuração USB autorizada pelo proprietário.

```bash
adb devices
python3 scripts/collect_device_info.py --output diagnostic.json
```

Depois, abra **Diagnóstico → Importar JSON** no app. Sem `--output`, o coletor imprime o JSON no terminal.

O script executa apenas `getprop`, `uname -r` e leitura de `/proc/version`. Ele não solicita root e não modifica o aparelho. Arquivos `diagnostic*.json` são ignorados pelo Git; remova relatórios quando não forem mais necessários.

## Android

O shell nativo usa Capacitor 8. Requisitos para compilar:

- Node.js 22.12+;
- JDK compatível com a versão do Android Gradle Plugin do projeto;
- Android SDK com `compileSdk 36`;
- Android Studio ou Gradle via linha de comando.

```bash
npm install
npm run android:sync
npm run android:open
```

No Android Studio, execute a configuração `app` em um aparelho autorizado. Para linha de comando, após configurar o SDK:

```bash
cd android
./gradlew testDebugUnitTest assembleDebug
```

O APK debug ficará em `android/app/build/outputs/apk/debug/`. Não há APK de release assinado neste incremento.

### Limites da leitura nativa

`DeviceInfoPlugin` lê `android.os.Build`, `/proc/sys/kernel/osrelease`, `/proc/version` e algumas propriedades não sensíveis via `getprop`. Nem todo firmware expõe o estado real do bootloader; nesse caso o app retorna `unknown`, nunca presume desbloqueio.

## Estrutura

```text
src/
  data/methods.ts          catálogo local datado, sem payloads
  lib/compatibility.ts     correspondência e decisão fail-closed
  lib/device.ts            normalização, sanitização e completude
  lib/report.ts            importação/exportação com allowlist de campos
  pages/                   visão geral, diagnóstico, métodos e segurança
  plugins/deviceInfo.ts    ponte tipada para o Android
android/                   shell Capacitor e plugin nativo somente leitura
scripts/                   coletor ADB e geração reproduzível de assets
docs/                      arquitetura, roadmap e registro do alvo
```

## Próximas etapas

1. Coletar diagnósticos reais e documentar cada firmware SM-G990E separadamente.
2. Revisar a aplicabilidade do DFRoot ao kernel exato e às mitigações Samsung.
3. Só então projetar um adaptador independente, com artefatos reproduzíveis e verificação de integridade.
4. Validar em hardware autorizado com backup e recuperação; manter execução desativada até haver evidência suficiente.

Consulte [docs/ROADMAP.md](docs/ROADMAP.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) e [docs/devices/SM-G990E.md](docs/devices/SM-G990E.md).

## Fontes externas

- DFRoot: <https://github.com/diabl0w/DFRoot> (GPL-2.0)
- Root My Galaxy: <https://github.com/BuSung-dev/Root-My-Galaxy> (Apache-2.0)
- Catálogo de payloads: <https://github.com/BuSung-dev/Root-My-Galaxy-Payloads> (Apache-2.0)
- Magisk: <https://github.com/topjohnwu/Magisk> (GPL-3.0)

Nenhum código ou binário desses projetos foi copiado para este repositório nesta fase. Referências não implicam endosso nem compatibilidade. Ao reutilizar código no futuro, preserve licença, autoria e avisos aplicáveis.

## Uso autorizado

Use somente em aparelhos próprios ou com autorização explícita. Root e exploração de kernel podem causar perda de dados, bootloop, panic, alterações permanentes de Knox/garantia e exposição a outros riscos de segurança. Diagnóstico não é atestado de vulnerabilidade.
