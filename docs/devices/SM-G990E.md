# Registro do alvo: Galaxy S21 FE 5G Exynos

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
| `G990EXXSIGYI3` | `5.4.242-30976065-abG990EXXSIGYI3` | 15 | Executor experimental integrado | [Relato comunitário](https://github.com/kurtulusakyuz/IonStack_S21/issues/3); não testado pelo projeto |
| `G990EXXSOHZH4` | `5.4.242-32179049-abG990EXXSOHZH4` | 16 | **Bloqueado** | Confirmado pela captura do usuário; sem artefato integrado/verificado |
| Outros | Outros | Outros | **Bloqueado** | Sem alvo exato |

O relato GYI3 descreve root temporário antes da correção DEFEX posterior; essa correção foi confirmada pelo autor em G991B, mas não novamente em G990E. A interface, portanto, usa “experimental/community-reported”, não “device-tested”.

HZH4 foi confirmado no aparelho do usuário em 24/10/2026. A pesquisa de ports, módulos e fontes está registrada em [../HZH4_RESEARCH.md](../HZH4_RESEARCH.md); nenhum executor compatível foi recuperado.

## Rotas

| Rota | Estado |
| --- | --- |
| DFRoot for S21 / DirtyFrag | Integrado somente para GYI3, com preflight nativo |
| Root My Galaxy / GhostLock | Sem alvo r9s no catálogo consultado; não usar perfis de outros modelos |
| Magisk + bootloader | Rota manual separada; depende de desbloqueio oficial e firmware AP exato |

## Dados necessários para validação própria

- [ ] modelo, codinome, SoC e ABI;
- [ ] Android/SDK e patch de segurança;
- [ ] fingerprint e `ro.build.version.incremental`;
- [ ] `uname -r` e `/proc/version`;
- [ ] bootloader, se exposto;
- [ ] hash do boot.img e dos artefatos do port;
- [ ] log completo da cadeia, resultado de `id`, `/proc/modules` e estado SELinux;
- [ ] comportamento após reboot e limpeza dos arquivos de suporte.

Não incluir IMEI, serial, número de telefone, contas, operadora, localização ou identificadores de rede.

## Critérios para alterar o status

- **Community-reported → device-tested:** execução reproduzida pelo projeto ou por evidência revisável no aparelho exato, incluindo recuperação.
- **Qualquer estado → bloqueado:** divergência de identidade, artefato desconhecido, comportamento fora do previsto ou tentativa em segundo plano.
- **Novo firmware:** exige port e artefatos próprios; editar o preflight isoladamente é proibido.
