# Arquitetura ativa — S24+ EZIF

Tentativa de root temporário autorizado para um único **SM-S926B/e2s/S926BXXUHEZIF**, em uma tela mínima baseada na 0.3.3. O port é experimental; o teste físico de 25/10/2026 falhou no patch #1 do DirtyFrag, antes do root e do KernelSU. Compatibilidade aproximada e sucesso simulado são falhas de segurança.

## Interface e controller

`App.tsx` renderiza somente `OneClickRootPage`. O botão chama `RootEngine.start({acceptedRisk:true})`; não há páginas internas, autoboot ou Shizuku. `RootEnginePlugin` mantém executor próprio, guarda de foreground, uma tentativa por boot, status do aparelho/Manager e eventos de log/progresso.

`RootLogStore` grava o log no armazenamento privado. A UI o restaura ao abrir sem transformar o conteúdo em evidência de root.

## Preflight em duas camadas

- `RootTarget`: modelo, codinome, firmware, KMI, Android 17/API 37 e ABI;
- `native_ezif_preflight`: propriedades Android e `uname` antes do primeiro patch;
- `preflight_hook_staging`: validação read-only do destino do shellcode antes de `patch_ko`;
- Manager Samsung 32687 exigido pelo controller;
- `KernelInfo`: `os.version`, `/proc/sys/kernel/osrelease` e `uname -r`.

## Native engine

| Componente | Função |
| --- | --- |
| `exp.c` | DirtyFrag, patches, gates, probes, readback e trigger |
| `elf_parser.c` | hook ELF e staging fail-closed: colisões, zeros, página e caverna alinhada |
| `libcxx.S` | shellcode da cadeia 0.3.3/dfroot-s21 |
| `splicehelper.c` | acesso vendor via domínio `crash_dump` |
| `module_vermagic.c` | cópia do ELF e substituição controlada somente de `.modinfo` |
| `dirtyfrag-android14-6.1.ko` | df_self original, hash fixo e `__versions` vazio |
| `VendorTarget` | caminho fixo e capacidade mínima, sem inventário inventado |

O destino `/vendor/lib64/libstagefright_flacdec.so` é sondado via `crash_dump`; nenhum bloco parcial pode ser aceito. O sufixo do release é lido no aparelho, não derivado de outro firmware.

## KernelSU e evidência

Depois do daemon, `id -u` precisa imprimir exatamente `0`. `deploy.sh` instala o `ksud` oficial 32687 como arquivo real em `/data/adb/ksud`, o módulo oficial em `/dev/k.ko` e `e2s-load.sh`; ele remove o link legado antes da cópia para evitar um ciclo de symlinks.

O wrapper executa `ksud insmod /dev/k.ko allow_shell=1` de forma síncrona. Em seguida exige `debug info` com `version: 32687`, `uapi_version: 5` e `lkm: true`, e roda `install`, `post-fs-data`, `services` e `boot-completed`. O rc gravado em `/dev/dfKsuRc` só é zero depois de todas essas etapas. O Java exige rc zero e repete `id -u` antes do estágio final.

O módulo HZH4, o `insmod` da plataforma e os scripts `mrun` não participam. O Manager não é aberto pela cadeia; o log privado permanece disponível para auditoria.

## Proveniência e CI

| Arquivo | Função |
| --- | --- |
| `scripts/fetch_e2s_ksu.py` | baixa o par oficial Samsung 32687 (`ksud` + `kko`) com tamanho/hash fixos |
| `scripts/module_vermagic_test.py` | compila/testa o adaptador C no host |
| `scripts/elf_parser_test.py` | reproduz layouts ELF, inclusive a colisão HZH4, sem blobs proprietários |
| `scripts/verify_e2s_engine.py` | proveniência, hashes, cadeia e política de autoboot |
| `.github/workflows/validate.yml` | testes web/Python/JVM, NDK, APK e prerelease `[release]` |

O repositório permanece privado e o APK é distribuído por GitHub Releases. Nenhum CI afirma root em hardware.

## Resultado físico e itens ainda não validados

- **Falha confirmada:** `79/82 bad (round 4)`, `patch #1 failed: -1`, DirtyFrag `rc=3` em 25/10/2026;
- root, carregamento de módulo, KernelSU e recuperação em SM-S926B/EZIF físico — não alcançados;
- kernel EZIF e `Module.symvers` completos;
- imports, layouts, CFI/PAC, RKP, DEFEX e SELinux do alvo;
- inventário vendor completo;
- causa de qualquer reboot sem log final.

Documentos HZH4 restantes são históricos e não descrevem o executor ativo desta linha.
