# Registro do alvo: Galaxy S21 FE 5G Exynos

## Identidade inicial

| Campo | Valor esperado | Confiança |
| --- | --- | --- |
| Modelo | `SM-G990E` (inclusive variante dual-SIM) | Identidade do projeto |
| Codinome | `r9s` | Deve ser confirmado no diagnóstico |
| SoC | Exynos 2100 | Deve ser confirmado no diagnóstico |
| ABI principal | `arm64-v8a` | Esperado; confirmar no aparelho |
| Nome comercial | Samsung Galaxy S21 FE 5G | Não suficiente para compatibilidade |

**Não equivalentes:** SM-G990B/SM-G990B2 (`r9q`, Snapdragon), SM-G990U/U1/W e qualquer outro Galaxy. Um nome semelhante ou a mesma versão base de kernel não autoriza reutilização de perfil.

## Estado em 25/10/2026

| Rota | Estado | Motivo |
| --- | --- | --- |
| DFRoot / DirtyFrag | Em pesquisa | O upstream genérico não é, por si só, evidência de um port para este firmware Samsung |
| Root My Galaxy / GhostLock | Sem alvo r9s no catálogo consultado | Não usar perfis Snapdragon ou de outros modelos |
| Magisk + bootloader | Rota manual | Depende de desbloqueio oficial, firmware AP exato e procedimento documentado |
| Execução integrada neste app | Desativada | Fase 01 contém somente diagnóstico |

## Dados necessários para o primeiro relatório real

- [ ] `ro.product.model`;
- [ ] `ro.product.device`;
- [ ] SoC/hardware;
- [ ] versão do Android e SDK;
- [ ] patch de segurança;
- [ ] `ro.build.version.incremental` / firmware;
- [ ] fingerprint completo;
- [ ] `uname -r` completo;
- [ ] `/proc/version` completo;
- [ ] estado do bootloader, se exposto; caso contrário, `unknown`.

Não incluir IMEI, serial, número de telefone, contas, operadora, localização ou identificadores de rede.

## Matriz de firmwares

Nenhum firmware foi validado por este projeto ainda.

| Firmware | Kernel release | Fingerprint (hash ou referência) | Resultado | Evidência |
| --- | --- | --- | --- | --- |
| _Aguardando coleta autorizada_ | — | — | Não testado | — |

Cada linha futura deve apontar para um relatório revisado. Não copiar um resultado entre linhas.

## Perguntas de pesquisa para DFRoot

1. O kernel exato contém a correção ou mitigação relevante?
2. O caminho genérico do upstream é aplicável às políticas SELinux e às mitigações Samsung deste build?
3. Existe um módulo específico para este kernel, com toolchain e vermagic documentados?
4. Qual é o comportamento de recuperação após falha ou reboot?
5. Como impedir carregamento acidental em qualquer outro firmware?

Essas perguntas devem ser respondidas por análise e evidência, não por tentativas repetidas no aparelho.

## Critérios para alterar o status

- **Em pesquisa → alvo em análise:** identidade completa e evidência técnica vinculada a um firmware.
- **Alvo em análise → testado em hardware:** resultado reproduzido em aparelho autorizado, com logs e recuperação documentados.
- **Testado → integrado:** artefatos verificáveis, preflight, consentimento, limites de execução e revisão de segurança.
- **Qualquer estado → bloqueado:** divergência de identidade, artefato desconhecido ou comportamento fora do previsto.
