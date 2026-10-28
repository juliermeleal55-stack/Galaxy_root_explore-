# Port experimental HZH4 — SM-G990E / Android 16

> **Documento histórico:** não descreve o executor ativo da linha `0.3.3-s24.1`. Os scripts e módulos HZH4 referenciados abaixo foram removidos deste build S24; o trabalho HZH4 não é apresentado como concluído.

Data da revisão: 28/10/2026.

## Alvo confirmado pelo usuário

```text
Modelo:          SM-G990E
Dispositivo:     r9s / Exynos 2100
Android:         16 / API 36
Patch:           2026-08-05
Firmware:        G990EXXSOHZH4
Kernel:          5.4.242-32179049-abG990EXXSOHZH4
```

A captura fornecida mostra o DFRoot genérico 4.7 encerrando com `Unsupported kernel 5.4 android 11`. Isso é rejeição do loader genérico, não evidência de que um port específico seja impossível.

## Resultado físico da V11 e defeito de staging confirmado

A V11 (`0.3.11`, versionCode 14, commit `fce26ae`) foi compilada em 25/10/2026 às 21:49:27 no fuso UTC-3. O último dos 15 registros `KP` preservados ocorreu às 21:52:24, com `RCNT: 15`, `SWRESET` e `PANIC: Attempted to kill init! exitcode=0x0000000b`. A proximidade de 2 minutos e 57 segundos e a fase persistida `native_dfself_broker_trigger` fazem desse o evento fortemente correlacionado à V11. Não houve evidência de daemon, módulo carregado ou UID 0.

Os `recovery/last_kmsg*` preservados são capturas truncadas de boot/recovery e não contêm o call trace do evento. Por isso, o sinal 11 do `init` está estabelecido como falha imediata, mas não se afirma que uma instrução específica seja a única causa.

Uma inspeção read-only da `/system/lib64/libc++.so` HZH4 confirmou independentemente um defeito real no cálculo do staging da V11:

| Item | Valor |
| --- | --- |
| `PT_LOAD` executável | offset `0x0778c0`, tamanho `0x07f4c0` |
| Destino calculado pela V11 | `0x0f6d80` |
| Início do próximo `PT_LOAD` RW / `.data.rel.ro` | `0x0f6d80` |
| Estágio gravado | 1328 bytes (`0x530`) |
| Página do aparelho | 4096 bytes |
| Slack real na página executável | 640 bytes |
| Maior sequência contígua de zeros no executável | 8 bytes em `0x779c8` |
| Cavernas de 1328 bytes | nenhuma |

`.text`, `__lcxx_override` e `.plt` ocupam o segmento executável; `__lcxx_override` tem somente `0x144` bytes e não é espaço livre. Portanto, a V11 não tinha staging seguro nessa biblioteca e escreveu sobre o início de `.data.rel.ro`. Readback correto comprovava somente a escrita, não que o destino fosse utilizável.

A proteção genérica adicionada ao executor atual valida o staging antes do primeiro patch, rejeita colisões com `PT_LOAD`/seções/metadados, exige padding nulo e procura somente cavernas de zeros alinhadas. O fixture sintético de `scripts/elf_parser_test.py` reproduz esse layout sem armazenar a biblioteca proprietária. Essa correção **bloqueia a tentativa insegura; não cria staging novo, não valida root e não reativa o HZH4 no build S24**. Fazer a cadeia funcionar exige uma estratégia executável diferente, ainda não validada.

## Base e pesquisa

| Fonte | Resultado |
| --- | --- |
| `diabl0w/DFRoot` v4.7 | Não possui KMI 5.4 para este aparelho. |
| `kurtulusakyuz/dfroot-s21` | Base escolhida, commit `5770730529430497d964dba91591df279e994c81`; os binários originais são G991B/HZC2. |
| `meesam4687/dfroot-s21fe` | O índice descreve um port HZH4, mas repositório, API e `git ls-remote` retornam 404. Nenhum código ou release recuperável foi localizado. |
| Root My Galaxy issue #789 | Solicitação HZH4 sem payload publicado. |
| `r0xx3z/android_kernel_samsung_r9s` | Fonte recente é 5.4.304-openela, não o fonte exato 5.4.242/HZH4. |
| GhostLock/Root My Galaxy | Nenhum perfil r9s/HZH4 encontrado; perfis de outros modelos não são reutilizados. |

O cache do port indisponível serviu apenas como pista de arquitetura. Esta implementação foi derivada dos artefatos auditáveis do DFRoot S21, não de código atribuído ao repositório ausente.

## Derivação implementada

`scripts/build_hzh4_port.py` reproduz dois artefatos HZH4 e `scripts/verify_s21_engine.py` exige seus hashes na CI:

| Artefato | SHA-256 derivado |
| --- | --- |
| `dirtyfrag-android16-5.4.ko` | `1394aa2cb914e4390fc21ebb76199a5bf60861f6464c52868297a2a294aaf4bd` |
| `kko` (KernelSU) | `3fdc5c2d9e3e06ea0911d4452e9741d63f9883cb2dd4dbf731e9563b86fec4ae` |

A transformação é deliberadamente limitada:

1. Exige o SHA-256 exato de cada fonte HZC2.
2. Exige ELF64 little-endian/AArch64 e seção `__versions` presente e vazia; não há entradas CRC a adaptar.
3. Substitui `5.4.242-30958140-abG991BXXSJHZC2` por `5.4.242-32179049-abG990EXXSOHZH4` em `vermagic`.
4. As strings têm o mesmo tamanho. O script comprova prefixo, sufixo e tamanho idênticos, portanto nenhum endereço ou seção é deslocado.
5. Somente 11 posições de bytes mudam em cada arquivo, todas dentro da identidade de release.

O bootstrap possui somente cinco imports indefinidos (`__stack_chk_fail`, `__stack_chk_guard`, `param_ops_charp`, `printk` e `sprint_symbol`) e procura `kallsyms_lookup_name` em runtime. Isso torna a tentativa tecnicamente plausível, não comprovada.

O seletor nativo exige **Android 16 + kernel 5.4** e não faz fallback para outra versão do Android. O Java mantém o alvo HZH4 completo e rejeita GYI3, outros kernels, r9q e demais modelos.

### Alvo vendor confirmado na imagem HZH4

A tentativa 0.3.2 mostrou que o Java recebe `0B` ao consultar os caminhos vendor. Uma inspeção read-only da imagem pública exata `G990EXXSOHZH4_ZTO` confirmou que isso não significa arquivo vazio ou ausente. O inventário textual está em [HZH4_VENDOR_LIB64.md](HZH4_VENDOR_LIB64.md), sem blobs proprietários.

O alvo inicial agora é `/vendor/lib64/libstagefright_flacdec.so`, com **106.120 bytes** no HZH4, suficiente para o `df_self` de 10.448 bytes e usado como codec sob demanda. Os fallbacks antigos não são apropriados: `libbinderdebug.so` não aparece no inventário e `libstagefrighthw.so` tem somente 11.512 bytes.

Um tamanho não zero divergente é rejeitado no Java. Quando o `stat` do app é ocultado por SELinux, o nativo usa a ponte `crash_dump` para ler o último bloco esperado antes de qualquer escrita no vendor. Ausência, permissão negada ou arquivo menor interrompe a cadeia. Após o patch, todos os blocos do KO precisam ser confirmados por readback; cinco rodadas sem verificação limpa agora são falha, não autorização para carregar um módulo parcial.

## Limites que continuam abertos

Mudar `vermagic` **não prova compatibilidade**. Ainda não foi possível estabelecer, sem o kernel exato ou um teste físico:

- disponibilidade e ABI de todos os símbolos importados, especialmente os numerosos imports do KernelSU;
- layouts de estruturas, CFI/PAC, RKP, DEFEX e comportamento SELinux do HZH4;
- confiabilidade do DirtyFrag e adequação integral do alvo vendor nesta build;
- se o daemon uid=0, o carregamento do `kko`, mounts e serviços completarão sem panic/reboot.

O app, portanto, identifica o resultado como **experimental derivado e fisicamente não testado**. Uma falha de `insmod`, símbolo ausente ou reboot é um resultado possível; nenhum sucesso é presumido.

## Validação física necessária

1. Backup e recuperação disponíveis; instalar o APK e KernelSU Manager 32601 compatível.
2. Conferir o preflight HZH4, manter o app aberto e fazer uma única tentativa.
3. Preservar o log completo, incluindo seleção do KO, alvo vendor, daemon, `id`, `/proc/modules`, mounts e serviços.
4. Registrar qualquer falha de símbolo, módulo, CFI/DEFEX ou reinicialização sem repetir a cadeia no mesmo boot.
5. Após reboot, confirmar que root/módulos saíram e verificar arquivos de suporte remanescentes em `/data/adb`.

Até essa evidência existir, o projeto não afirma que HZH4 foi rooteado nem que o port é seguro.
