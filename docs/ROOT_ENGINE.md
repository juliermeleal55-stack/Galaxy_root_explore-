# Engine E2S/EZIF — 0.3.3-s24.1

## Escopo

Este documento descreve somente o build separado para **SM-S926B / e2s / S926BXXUHEZIF**. A implementação parte da 0.3.3 e não reutiliza a rota V11/HZH4. O teste físico de 25/10/2026 falhou no patch #1 do DirtyFrag (`79/82 bad`, `rc=3`); não há evidência de root ou compatibilidade EZIF.

## Gates antes da exploração

O plugin Java e `patch_ko` no nativo devem concordar com:

- modelo `SM-S926B` e dispositivo `e2s`;
- incremental `S926BXXUHEZIF`;
- Android `17`, SDK `37`, ABI `arm64-v8a`;
- release igual a `6.1.162-android14-11` ou com sufixo iniciado por `-`;
- KernelSU Manager `me.weishu.kernelsu` versionCode `32687`;
- consentimento pelo clique, app em foreground e nenhuma tentativa anterior consumida no boot.

Outros modelos S24 e o perfil HZH4 não são equivalentes. O nativo repete as propriedades antes de modificar `crash_dump64`.

## Preflight de staging do hook

Antes de `patch_ko`, `preflight_hook_staging` examina a `libc++.so` em modo somente leitura com o tamanho real do estágio, já alinhado a 16 bytes. O seletor:

1. calcula o slack da página com o `PAGESIZE` do aparelho;
2. aceita tail padding somente se a faixa já existir no arquivo, for toda nula e não colidir com outro `PT_LOAD`, seção ou metadados ELF;
3. se o tail não servir, procura uma sequência contígua de zeros dentro do `PT_LOAD` executável, com início alinhado a 16 bytes e capacidade para todo o estágio;
4. aborta antes do primeiro patch se não houver área válida. Um readback correto não é considerado prova de que o destino seja seguro.

A validação é repetida imediatamente antes de `patch_hook`, pois o primeiro preflight não altera a biblioteca. Os testes de host em `scripts/elf_parser_test.py` cobrem tail livre, tail não nulo, colisão com outro segmento, caverna alinhada e o layout HZH4 que levou a V11 a selecionar `.data.rel.ro`. Não há blob Samsung no fixture.

Essa proteção reduz o risco de corrupção do staging, mas não comprova o assembly, o trigger, o kernel nem a compatibilidade física EZIF.

## DirtyFrag e df_self

O seletor usa o KMI `android14-6.1`, mesmo com o sistema em Android 17. O arquivo `dirtyfrag-android14-6.1.ko` é o mesmo do upstream e possui `__versions` vazio.

`module_vermagic.c` cria uma cópia privada do ELF e substitui somente a entrada `vermagic` de `.modinfo` pelo release completo de `uname`. A nova `.modinfo` é anexada e seu cabeçalho de seção é atualizado. O adaptador falha se o módulo não for AArch64 ELF64, tiver CRCs, tiver `.modinfo` malformada ou não contiver exatamente uma entrada `vermagic`.

Os testes no host verificam determinismo e preservação do cabeçalho ELF, `.text`, símbolos, relocamentos e todas as demais seções. Isso valida a transformação, **não** a ABI do kernel EZIF.

O destino vendor é fixo em `/vendor/lib64/libstagefright_flacdec.so`. Como não há inventário EZIF completo, `10448` bytes é apenas uma capacidade mínima conservadora, não o tamanho declarado da biblioteca. O nativo lê o último bloco necessário via `crash_dump`, grava o `df_self` e exige readback limpo antes do trigger.

## Evidência de root e KernelSU

1. O app aguarda os marcadores do daemon e faz o probe no socket `/dev/.sud`.
2. `id -u` é executado pelo daemon e sua saída precisa ser exatamente `0`; fases ou marcadores isolados não bastam.
3. `deploy.sh` instala o `ksud` oficial 32687 como arquivo real em `/data/adb/ksud`, o módulo oficial `android14-6.1` em `/dev/k.ko` e o wrapper E2S. O link antigo em `/data/adb/ksu/bin/ksud` é removido antes da cópia.
4. `e2s-load.sh` executa sincronamente:

   ```sh
   /data/adb/ksud insmod /dev/k.ko allow_shell=1
   /data/adb/ksud debug info
   /data/adb/ksud install
   /data/adb/ksud post-fs-data
   /data/adb/ksud services
   /data/adb/ksud boot-completed
   ```

   O `debug info` precisa conter exatamente `version: 32687`, `uapi_version: 5` e `lkm: true`; a verificação é repetida ao final. O loader usa o `ksuinit` correspondente para relocar kallsyms, não o `insmod` da plataforma.
5. O wrapper grava o código de saída real em `/dev/dfKsuRc`; o Java exige `0`. Um erro de `insmod`, identidade/UAPI, instalação ou estágio é uma falha, sem o retorno antecipado do `late-load`.
6. Uma segunda chamada `id -u` precisa retornar exatamente `0`. Só então `RootSession.kernelSuConfirmed` é definido e o estágio final é emitido. O DF root isolado não é apresentado como sucesso do KernelSU.

O Manager Samsung pode ocultar `/proc/modules` depois do carregamento. Por isso a visibilidade desse arquivo não é usada para anular uma conclusão já validada por `debug info`, `ksud rc=0` e root real. Em um processo novo, a flag process-local não sobrevive.

## Artefatos e persistência

- Nenhum flash de boot, AP ou vbmeta e nenhum desbloqueio de bootloader.
- O módulo/root é temporário até o reboot; arquivos em `/data/adb` podem persistir.
- O log é anexado a `s24-ezif-root.log` no armazenamento privado, limitado a aproximadamente 2 MB, e pode ser restaurado após falha/reboot.
- Não há receiver de boot, Shizuku ou promessa de execução em segundo plano.

## Verificação

`scripts/verify_e2s_engine.py` exige hashes do par oficial, assets legados removidos, preflight, adaptador ELF, wrapper síncrono com `debug info`, duas provas `id -u`, log privado e ausência de autoboot. A CI baixa `ksud` e `kko` com tamanho/hash fixos antes dessa verificação. Nenhum desses testes substitui um teste físico controlado no SM-S926B EZIF; o teste real desta revisão parou no patch #1, portanto os estágios posteriores continuam sem validação física.
