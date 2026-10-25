# Contribuindo

## Princípios

- Trabalhe somente com aparelhos próprios ou explicitamente autorizados.
- Não envie IMEI, serial, contas, tokens, backups ou dados pessoais.
- Não envie binários/payloads sem origem, licença, hash e procedimento de build.
- Não marque um método como compatível apenas porque o modelo ou a versão base do kernel coincide.
- Não adicione fallback automático entre firmwares ou métodos.
- Preserve avisos de licença, autoria e código correspondente de projetos externos.
- Não contorne preflight, consentimento ou foreground para “testar” outro aparelho.

## Mudanças no catálogo/executor

Toda alteração em `src/data/methods.ts`, `RootTarget.java` ou no engine deve incluir:

1. fonte pública e data da consulta;
2. modelo, codinome, firmware e kernel completos;
3. distinção entre relato comunitário e teste em hardware;
4. motivo para qualquer mudança de estado;
5. testes de aceitação e rejeição, incluindo firmware/modelo/kernel incorreto;
6. código correspondente, hashes e efeitos/recuperação documentados.

`canExecute` só pode ser verdadeiro para um executor integrado e alvo exato. Relato comunitário permite estado experimental, não alegação de validação pelo projeto.

## Relatórios de aparelho

Use o coletor ADB ou a leitura nativa. Revise o JSON e os logs antes de compartilhar. Resultados negativos e panics são úteis e não devem ser descartados.

## Validação local

```bash
npm test
npm run build
python3 -m unittest discover -s scripts -p '*_test.py'
npm run verify:engine
```

Se alterar o Android, execute também:

```bash
cd android
./gradlew testDebugUnitTest assembleDebug
```

Use o NDK/CMake fixados no README. Não envie APKs, keystores ou artefatos de build ao Git; Releases e Actions são os canais de distribuição.
