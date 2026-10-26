# Roadmap — linha S24+ EZIF

## Entregue em código

- [x] base 0.3.3 restaurada, sem a rota V11;
- [x] interface mínima, um clique, links, `By:Julier` e log privado recuperável;
- [x] preflight Java/nativo para SM-S926B/e2s/S926BXXUHEZIF, Android 17/API 37 e KMI 6.1.162;
- [x] Manager Samsung 32687 e par oficial `ksud`/`kko` com hashes fixos;
- [x] carregamento síncrono por `ksud insmod`, evidência `debug info` e estágios explícitos;
- [x] remoção do módulo HZH4, `insmod` da plataforma e userspace antigo da cadeia;
- [x] adaptador `.modinfo` em memória com testes de preservação do ELF;
- [x] probe/readback vendor e duas provas reais `id -u = 0`;
- [x] verificador de proveniência e workflow de APK/prerelease;
- [x] CI com download oficial do par `ksud`/`kko` e compilação NDK/JVM;
- [x] prerelease separado `v0.3.3-s24.1` publicado após CI verde;
- [x] teste físico único em SM-S926B/EZIF registrado: **falhou no patch #1 do DirtyFrag**, sem root.

## Pendente

- [ ] recuperar o log privado completo, se necessário; o resultado do screenshot já foi analisado;
- [ ] obter evidência real de root e Manager ativo antes de qualquer afirmação de compatibilidade;
- [ ] investigar somente uma primitiva/abordagem diferente e validada; não alterar offsets ou vermagic aleatoriamente nem repetir a mesma cadeia como se fosse correção;
- [ ] se uma futura tentativa chegar ao módulo, auditar o kernel EZIF/symvers e a capacidade vendor antes de qualquer alteração.

HZH4 permanece uma linha histórica separada. Nenhum item acima representa correção ou validação do trabalho HZH4 anterior.
