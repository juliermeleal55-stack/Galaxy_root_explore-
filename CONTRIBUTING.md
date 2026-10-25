# Contribuindo

## Princípios

- Trabalhe somente com aparelhos próprios ou explicitamente autorizados.
- Não envie IMEI, serial, contas, tokens, backups ou dados pessoais.
- Não envie binários/payloads sem origem, licença, hash e procedimento de build.
- Não marque um método como compatível apenas porque o modelo ou a versão base do kernel coincide.
- Não adicione fallback automático entre firmwares ou métodos.
- Preserve avisos de licença e autoria de projetos externos.

## Mudanças no catálogo

Toda alteração em `src/data/methods.ts` deve incluir:

1. fonte pública e data da consulta;
2. modelo e codinome completos;
3. distinção entre análise estática e teste em hardware;
4. motivo para qualquer mudança de estado;
5. testes de aceitação e de rejeição, incluindo firmware/modelo incorreto.

Um alvo com `adapterIntegrated=false` não pode ser apresentado como executável. Nesta fase, `canExecute` permanece falso.

## Relatórios de aparelho

Use o coletor ADB ou a leitura nativa. Revise o JSON antes de compartilhar e remova qualquer informação que não seja necessária. Resultados negativos são úteis e não devem ser descartados.

## Validação local

```bash
npm test
npm run build
python3 -m py_compile scripts/collect_device_info.py
```

Se alterar o Android, execute também os testes JVM e o build debug com o SDK configurado.
