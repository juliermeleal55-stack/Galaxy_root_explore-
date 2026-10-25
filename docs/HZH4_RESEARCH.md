# Pesquisa HZH4 — SM-G990E / Android 16

Data da revisão: 24/10/2026.

## Alvo confirmado pelo usuário

```text
Modelo:          SM-G990E
Dispositivo:     r9s / Exynos 2100
Android:         16 / API 36
Patch:           2026-08-05
Firmware:        G990EXXSOHZH4
Kernel:          5.4.242-32179049-abG990EXXSOHZH4
```

A captura fornecida mostra o DFRoot genérico 4.7 encerrando com `Unsupported kernel 5.4 android 11`. Isso é rejeição de compatibilidade do loader genérico, não evidência de que um port específico seja impossível.

## Resultado da pesquisa

| Fonte | Resultado |
| --- | --- |
| `diabl0w/DFRoot` v4.7 | Não possui KMI 5.4 para este aparelho; o erro da captura é esperado. |
| `kurtulusakyuz/dfroot-s21` | Código disponível, mas `df_self` e `kko` têm `vermagic=5.4.242-30958140-abG991BXXSJHZC2`; não servem para HZH4. |
| `meesam4687/dfroot-s21fe` | O índice de busca descreve um port HZH4 com resolver em runtime e KernelSU. Repositório, API e `git ls-remote` retornam 404. Nenhum fork, PR, código ou release recuperável foi localizado. |
| Root My Galaxy issue #789 | Solicitação exata de HZH4 permanece aberta, sem comentários e sem payload. |
| `r0xx3z/android_kernel_samsung_r9s` | Fonte recente é 5.4.304-openela; não é o fonte exato 5.4.242/HZH4. |
| GhostLock/Root My Galaxy | Nenhum perfil r9s/HZH4 encontrado; offsets de outros modelos não podem ser reutilizados. |

O cache do port desaparecido é uma pista de arquitetura, não uma dependência executável nem validação do projeto:
<https://github.com/meesam4687/dfroot-s21fe>.

## Por que o executor atual não foi simplesmente liberado

Os módulos atuais declaram `modversions` e o `vermagic` do G991B/HZC2. Alterar apenas a string de firmware ou o texto `vermagic` não reconstrói símbolos, layouts, CRCs, endereços ou hooks para o r9s/HZH4. Um `insmod` forçado pode falhar ou provocar panic.

O app, portanto, mostra HZH4 como bloqueado e não chama o exploit com artefatos de outro kernel.

## O que é necessário para um port executável

1. Recuperar o fonte do `dfroot-s21fe`, **ou** obter o `Kernel.tar.gz` exato de HZH4 e o toolchain correspondente.
2. Conferir defconfig, `Module.symvers`, `vermagic`, CFI/PAC/RKP/DEFEX e tamanho do alvo `/vendor/lib64`.
3. Reconstruir o módulo de bootstrap e o KernelSU para `5.4.242-32179049-abG990EXXSOHZH4`.
4. Revisar o resolver e quaisquer endereços específicos; não copiar offsets do G991B.
5. Verificar hashes e código correspondente na CI.
6. Testar fisicamente no SM-G990E/HZH4 com backup e recuperação, registrando `id`, `/proc/modules`, SELinux, mounts, serviços e reboot.

Sem esses artefatos, não há base honesta para afirmar que um clique fará root nesse firmware.
