# Registro do alvo: Galaxy S21 FE 5G Exynos

> **Histórico:** este perfil está bloqueado e não é executado pela linha separada `0.3.3-s24.1`. O estado abaixo não representa uma correção HZH4 nem o build S24 ativo.

## Identidade

| Campo | Valor esperado |
| --- | --- |
| Modelo | `SM-G990E` (inclusive variante dual-SIM) |
| Codinome | `r9s` |
| SoC | Exynos 2100 |
| ABI principal | `arm64-v8a` |

**Não equivalentes:** SM-G990B/SM-G990B2 (`r9q`, Snapdragon), SM-G990U/U1/W, SM-G991B/o1s e qualquer outro Galaxy. Mesma versão base de kernel não autoriza reutilização de perfil.

## Matriz em 24/10/2026

| Firmware | Kernel | Android | Estado no app | Evidência |
| --- | --- | --- | --- | --- |
| `G990EXXSOHZH4` | `5.4.242-32179049-abG990EXXSOHZH4` | 16 | **Tentativa experimental integrada** | Derivação vermagic-only auditável; sem teste físico |
| `G990EXXSIGYI3` | `5.4.242-30976065-abG990EXXSIGYI3` | 15 | **Bloqueado nesta versão** | Relato comunitário histórico, mas não é o alvo do binário HZH4 |
| Outros | Outros | Outros | **Bloqueado** | Sem alvo exato |

HZH4 foi confirmado no aparelho do usuário em 24/10/2026. O app agora contém um port experimental derivado dos artefatos S21, com módulos identificados para o release HZH4, seleção Android 16/5.4 e guarda de tamanho do alvo vendor. Isso habilita uma tentativa real, não uma declaração de compatibilidade validada. Detalhes e hashes: [../HZH4_RESEARCH.md](../HZH4_RESEARCH.md).

## Rotas

| Rota | Estado |
| --- | --- |
| DFRoot for S21 / DirtyFrag | Integrado somente para HZH4, experimental e sem validação física |
| Root My Galaxy / GhostLock | Sem alvo r9s no catálogo consultado; não usar perfis de outros modelos |
| Magisk + bootloader | Rota manual separada; depende de desbloqueio oficial e firmware AP exato |

## Evidência necessária para validação

- [x] modelo, codinome, SoC e ABI informados;
- [x] Android/SDK, patch, firmware e `uname -r` confirmados pela captura;
- [ ] log completo de uma tentativa HZH4;
- [ ] resultado de `id`, daemon e `/proc/modules`;
- [ ] estado SELinux, mounts e serviços;
- [ ] comportamento após reboot e arquivos de suporte remanescentes.

Não incluir IMEI, serial, número de telefone, contas, operadora, localização ou identificadores de rede.

## Critérios para alterar o status

- **Experimental-derived → device-tested:** execução reproduzida no aparelho exato, com evidência revisável de root e recuperação.
- **Qualquer estado → bloqueado:** divergência de identidade, artefato desconhecido, comportamento fora do previsto ou tentativa em segundo plano.
- **Novo firmware:** exige revisão de artefatos e compatibilidade; editar somente o preflight é proibido.
