# SM-G990E / Galaxy S21 FE Exynos / HZH4

## Identidade do executor V12

| Campo | Valor obrigatório |
| --- | --- |
| Modelo | `SM-G990E` |
| Codinome | `r9s` |
| SoC | Exynos 2100 |
| ABI | `arm64-v8a` |
| Android / API | 16 / 36 |
| Patch | `2026-08-05` |
| Firmware | `G990EXXSOHZH4` |
| Kernel | `5.4.242-32179049-abG990EXXSOHZH4` |
| Manager | `me.weishu.kernelsu` versionCode 32601 |

SM-G990B/B2 (`r9q`, Snapdragon), G990U/U1/W, G991B e qualquer outro aparelho não são equivalentes. O app não oferece fallback.

## Estado da evidência

- **V11:** reiniciou após `native_dfself_broker_trigger`, sem daemon ou UID 0 demonstrados. Não repetir.
- **V12:** staging migrado para `libbase::StringPrintf`, com 1.168 bytes, preflight/readback e serviço inline; ainda sem teste físico.
- **KernelSU V12:** integrado somente após root real, com `kko` HZH4 e prova 32601/UAPI 2/LKM; ainda sem teste físico.

A análise da V11 confirmou uma colisão de staging em `libc++.so`, mas não estabeleceu essa colisão como única causa do reboot. A V12 não afirma ter resolvido toda a cadeia.

## Critérios de uma tentativa válida

1. Backup, recuperação e ADB disponíveis; APK e Manager 32601 instalados.
2. Preflight exato, app em foreground e uma única ação explícita.
3. Preservar o log privado completo, inclusive em caso de reboot.
4. Root somente com round trip e `id -u` exatamente `0`.
5. KernelSU somente com `DFKSU_RC=0`, `version: 32601`, `uapi_version: 2`, `lkm: true` e segundo UID 0.
6. Se o root for confirmado e o KernelSU falhar, registrar **root-only** e não repetir no mesmo boot.

## Checklist pendente

- [ ] daemon/socket e primeira identidade UID 0;
- [ ] restauração nativa com rc 0;
- [ ] `insmod`, mounts/services e `debug info` HZH4;
- [ ] segunda identidade UID 0;
- [ ] Manager e permissões após a carga;
- [ ] remoção de root/LKM no reboot e inventário de arquivos remanescentes em `/data/adb`.

Não compartilhe IMEI, serial, contas, localização ou identificadores de rede nos logs.
