# Galaxy Root Explore

Laboratório Android para **diagnóstico e pesquisa de compatibilidade de root autorizado em Samsung Galaxy**, começando pelo **Galaxy S21 FE 5G Exynos — SM-G990E / `r9s` / Exynos 2100**.

> **Status: fase 02 — diagnóstico + Boot Lab estático.** O app não executa exploit, não chama `su`, não carrega módulos de kernel, não desbloqueia bootloader e não grava partições. O Boot Lab não é uma VM do Galaxy e não confirma vulnerabilidades.

## Baixar o APK

O APK debug e seu SHA-256 estão publicados na release [**v0.2.0-alpha.1 — Boot Lab Glass**](https://github.com/juliermeleal55-stack/Galaxy_root_explore-/releases/tag/v0.2.0-alpha.1). É um pré-lançamento; instale somente em aparelho próprio ou autorizado.

Como os APKs debug são gerados em runners diferentes da CI, a assinatura de desenvolvimento pode mudar entre releases. Se o Android recusar uma atualização por assinatura, desinstale a alpha anterior antes de instalar a nova. O app não persiste diagnósticos entre sessões.

## Por que este projeto existe

Root em Galaxy depende de mais do que o nome comercial do aparelho. Modelo, codinome, firmware, fingerprint e kernel precisam convergir. Em particular:

- **SM-G990E / `r9s`** é a variante Exynos e é o alvo inicial;
- **SM-G990B / `r9q`** é Snapdragon e não pode reutilizar um perfil Exynos;
- DFRoot/DirtyFrag é uma linha de pesquisa, não uma confirmação de suporte ao r9s;
- o catálogo upstream do Root My Galaxy/GhostLock consultado em **25/10/2026** não possui alvo SM-G990E/r9s;
- Magisk permanece uma rota manual condicionada ao desbloqueio oficial e ao firmware exato.

## Funcionalidades atuais

- Nova interface Glass em azul/ciano, responsiva e compartilhada entre web e Android;
- Boot Lab local para `boot.img` bruto, com Android boot headers v0–v4;
- SHA-256, limites de segmentos, compressão reconhecível, cmdline sanitizada e mapa binário;
- perfil de referência SM-G990E/r9s sem falsa certificação de origem;
- inventário ADB autorizado de serviços com busca por nome/interface;
- leitura nativa de propriedades públicas de build e kernel no Android;
- coletor ADB somente leitura e preenchimento manual;
- avaliação fail-closed das rotas DFRoot, Root My Galaxy e Magisk;
- exportação local de relatórios sem IMEI, serial ou identificadores únicos;
- 28 testes TypeScript e 6 testes Python para parsers, compatibilidade e privacidade.

## Boot Lab

### Analisar uma imagem

1. Obtenha o `boot.img` bruto da firmware exata do aparelho.
2. Se o arquivo estiver como `boot.img.lz4`, extraia-o primeiro com uma ferramenta confiável.
3. Abra **Boot Lab → Boot Image**.
4. Arraste o arquivo ou selecione manualmente. O limite é 128 MiB.
5. Revise estrutura, hash, perfil, segmentos, cmdline e achados de hardening.
6. Exporte somente o relatório JSON se precisar compartilhar a análise.

A imagem não é enviada nem executada. Header válido não prova autenticidade; versão de kernel não confirma CVE. Consulte [docs/BOOT_LAB.md](docs/BOOT_LAB.md).

### Mapear a superfície ADB

Com Android Platform Tools e um único aparelho autorizado:

```bash
adb devices
python3 scripts/collect_usb_surface.py --output usb-surface.json
```

Depois abra **Boot Lab → Superfície ADB → Importar usb-surface.json**. O inventário usa `id`, `getenforce`, `service list` e propriedades em allowlist. Não executa `adb root`, `su`, `setprop`, `pm grant` nem invoca os serviços encontrados.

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
python3 -m unittest discover -s scripts -p '*_test.py'
```

> Se o npm 10 instalado no sistema apresentar erro do Arborist ao resolver as versões atuais do Vite/Vitest, use `npx npm@12.2.1 install`. Não é necessário `--force` ou `--legacy-peer-deps`.

## Coletar diagnóstico via ADB

```bash
python3 scripts/collect_device_info.py --output diagnostic.json
```

Depois, abra **Diagnóstico → Importar JSON** no app. Sem `--output`, os coletores imprimem o JSON no terminal. Arquivos `diagnostic*.json`, `usb-surface*.json` e `boot-analysis*.json` são ignorados pelo Git; remova relatórios quando não forem mais necessários.

## Android

O shell nativo usa Capacitor 8. Requisitos para compilar:

- Node.js 22.12+;
- JDK 21;
- Android SDK com `compileSdk 36`;
- Android Studio ou Gradle via linha de comando.

```bash
npm install
npm run android:sync
npm run android:open
```

Para linha de comando, após configurar o SDK:

```bash
cd android
./gradlew testDebugUnitTest assembleDebug
```

O APK debug ficará em `android/app/build/outputs/apk/debug/`. As releases atuais são pré-lançamentos debug, não pacotes de produção assinados.

### Limites da leitura nativa

`DeviceInfoPlugin` lê `android.os.Build`, `/proc/sys/kernel/osrelease`, `/proc/version` e algumas propriedades não sensíveis via `getprop`. Nem todo firmware expõe o estado real do bootloader; nesse caso o app retorna `unknown`, nunca presume desbloqueio.

## Estrutura

```text
src/
  data/methods.ts          catálogo local datado, sem payloads
  lib/boot/                parser, relatórios e cliente do Boot Lab
  lib/compatibility.ts     correspondência e decisão fail-closed
  lib/device.ts            normalização, sanitização e completude
  pages/                   visão geral, diagnóstico, Boot Lab, métodos e segurança
  workers/                 análise de boot fora da thread principal
  glass-theme.css          tema azul compartilhado
  bootlab.css              componentes do laboratório
android/                   shell Capacitor e plugin nativo somente leitura
scripts/                   coletores ADB e geração reproduzível de assets
docs/                      arquitetura, Boot Lab, roadmap e registro do alvo
```

## Próximas etapas

1. Validar o Boot Lab com um boot.img oficial e um SM-G990E físico.
2. Documentar cada firmware separadamente, incluindo configuração e backports relevantes.
3. Projetar um backend dinâmico isolado somente se seus limites de emulação puderem ser expressos sem simular evidência do hardware real.
4. Revisar a aplicabilidade de uma única rota ao kernel exato antes de qualquer adaptador.
5. Manter execução e testes ativos desativados até haver evidência, recuperação e revisão suficientes.

Consulte [docs/ROADMAP.md](docs/ROADMAP.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/BOOT_LAB.md](docs/BOOT_LAB.md) e [docs/devices/SM-G990E.md](docs/devices/SM-G990E.md).

## Fontes externas

- Android boot image header: <https://source.android.com/docs/core/architecture/bootloader/boot-image-header>
- DFRoot: <https://github.com/diabl0w/DFRoot> (GPL-2.0)
- Root My Galaxy: <https://github.com/BuSung-dev/Root-My-Galaxy> (Apache-2.0)
- Catálogo de payloads: <https://github.com/BuSung-dev/Root-My-Galaxy-Payloads> (Apache-2.0)
- Magisk: <https://github.com/topjohnwu/Magisk> (GPL-3.0)

Nenhum código ou binário desses projetos de root foi copiado para este repositório. Referências não implicam endosso nem compatibilidade. Ao reutilizar código no futuro, preserve licença, autoria e avisos aplicáveis.

## Uso autorizado

Use somente em aparelhos próprios ou com autorização explícita. Root e exploração de kernel podem causar perda de dados, bootloop, panic, alterações permanentes de Knox/garantia e exposição a outros riscos de segurança. Diagnóstico e inventário não são atestados de vulnerabilidade.
