# Roadmap — linha S24+ EZIF

## Entregue em código, ainda sem validação física

- [x] base 0.3.3 restaurada, sem a rota V11;
- [x] interface mínima, um clique, links, `By:Julier` e log privado recuperável;
- [x] preflight Java/nativo para SM-S926B/e2s/S926BXXUHEZIF, Android 17/API 37 e KMI 6.1.162;
- [x] Manager Samsung 32687 e par oficial `ksud`/`kko` com hashes fixos;
- [x] carregamento síncrono por `ksud insmod`, evidência `debug info` e estágios explícitos;
- [x] remoção do módulo HZH4, `insmod` da plataforma e userspace antigo da cadeia;
- [x] adaptador `.modinfo` em memória com testes de preservação do ELF;
- [x] probe/readback vendor e duas provas reais `id -u = 0`;
- [x] verificador de proveniência e workflow de APK/prerelease.

## Pendente

- [ ] executar a CI com o download oficial do par `ksud`/`kko` e compilação NDK/JVM;
- [ ] publicar o prerelease separado `v0.3.3-s24.1` somente após CI verde;
- [ ] testar uma única vez em SM-S926B/EZIF com backup e recuperação;
- [ ] preservar e analisar o log privado, inclusive após reboot;
- [ ] obter evidência real de root e Manager ativo antes de qualquer afirmação de compatibilidade;
- [ ] se houver falha de módulo, auditar o kernel EZIF/symvers em vez de alterar offsets ou vermagic aleatoriamente.

HZH4 permanece uma linha histórica separada. Nenhum item acima representa correção ou validação do trabalho HZH4 anterior.
