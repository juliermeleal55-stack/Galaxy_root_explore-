# Pesquisa HZH4 — SM-G990E / Android 16

Revisão: 28/10/2026. Este documento registra a evidência física de UID 0 da `hzh4.2` e os limites da `hzh4.3`; nada disso é evidência de KernelSU em hardware.

## Alvo confirmado

```text
Modelo:      SM-G990E
Dispositivo: r9s / Exynos 2100
Android:     16 / API 36
Patch:       2026-08-05
Firmware:    G990EXXSOHZH4
Kernel:      5.4.242-32179049-abG990EXXSOHZH4
```

## Resultado físico da V11

A V11 (`0.3.11`, commit `fce26ae`) foi seguida de `SWRESET` e `PANIC: Attempted to kill init! exitcode=0x0000000b`, com a fase persistida `native_dfself_broker_trigger`. Não houve evidência de daemon ou UID 0. Os `last_kmsg` recuperados não continham o call trace do evento; portanto não se atribui o reboot a uma única instrução.

Uma inspeção read-only da `libc++.so` HZH4 confirmou um defeito real de staging:

| Item | Valor |
| --- | --- |
| Destino V11 | `0x0f6d80` |
| Estágio V11 | 1.328 bytes |
| Próximo `PT_LOAD` RW / `.data.rel.ro` | `0x0f6d80` |
| Página | 4.096 bytes |
| Slack executável restante | 640 bytes |
| Caverna suficiente | nenhuma |

A V11 não deve ser repetida. Readback correto provava escrita, não que o destino fosse utilizável.

## Estratégia V12

A V12 usa outra biblioteca e outro hook, medidos na imagem HZH4:

- `/system/lib64/libbase.so`;
- `android::base::StringPrintf` em `0x17e20`;
- staging em `0x2bb60`;
- primeira instrução `0xd104c3ff` (`sub sp, sp, #0x130`);
- estágio compacto de 1.168 bytes.

A preparação grava o estágio com trampoline desarmado, faz settling, arma explicitamente e dispara uma vez. O serviço inline usa gate UID/TID e mutex por boot. `dfm0` não é prova de root; a identidade UID 0 é independente.

O NDK rejeitou diferenças de rótulos em `.if` após o padding, tanto com símbolos globais quanto locais. A montagem usa agora guardas estruturais `.org 1160`/`.org 1168`; qualquer crescimento além do estágio falha, e o nativo repete a exigência 1160/1168 antes de escrever. Nenhum offset foi alterado por essa correção.

## Resultado físico da `hzh4.2` e revisão da limpeza

O log recuperado após reboot mostrou `native_daemon_ready`, o comando de identidade concluído, saída exata `0` e `root identity confirmed` com `dfROOTED` novo. Portanto o root temporário funcionou naquele boot. Em seguida houve `window closed early` e `@phase native_cleanup`, sem `java_native_restored`, deploy ou qualquer RC de KernelSU. O reboot encerrou esse root temporário antes da carga do LKM; o journal sobreviveu e foi lido por ADB.

A revisão encontrou tráfego de `SystemProperties` ainda ativo durante a restauração. A `hzh4.3` interrompe essa thread e aguarda seu término, restaura/verifica o trampoline, espera 250 ms já desarmada e só então restaura/verifica o estágio. Novos checkpoints separam trampoline, quiescência, estágio e cache drop. Essa corrida é um defeito concreto do código, mas não foi elevada a causa única comprovada do reboot; a eficácia da correção exige nova tentativa.

## Base e derivação

| Fonte | Uso |
| --- | --- |
| `diabl0w/DFRoot` | arquitetura DirtyFrag e pesquisa original |
| `kurtulusakyuz/dfroot-s21` `5770730529430497d964dba91591df279e994c81` | executor S21, `df_self`, KernelSU e suporte |
| `saadelasfur/proprietary_vendor_samsung_r9x` HZH4 ZTO | inventário read-only de boot/vendor/system |

`scripts/build_hzh4_port.py` exige fontes com hashes conhecidos e `__versions` vazio. A única transformação é a string de vermagic HZC2→HZH4, de mesmo comprimento, com prefixo/sufixo byte-idênticos.

| Artefato derivado | SHA-256 |
| --- | --- |
| `df_self` HZH4 | `1394aa2cb914e4390fc21ebb76199a5bf60861f6464c52868297a2a294aaf4bd` |
| `kko` HZH4 | `3fdc5c2d9e3e06ea0911d4452e9741d63f9883cb2dd4dbf731e9563b86fec4ae` |

O `kko` e o Manager fixados usam UAPI 2. O `kko` contém a constante de versão 32601 em `do_get_info`. O userspace `ksud` desse snapshot declara UAPI 4, mas seu subcomando `debug info` somente instala/encontra o fd `[ksu_driver]` e lê a estrutura comum `GET_INFO`, sem exigir igualdade prévia de UAPI. Por isso o loader o restringe a esse diagnóstico e não executa estágios `ksud` dependentes de UAPI; mounts e a interface do Manager usam `mrun.sh`/`ksudshim.sh`. A prova continua exigindo os valores informados pelo **kernel**: 32601/UAPI 2/LKM.

## Alvo vendor

O inventário read-only do vendor HZH4 identificou `/vendor/lib64/libstagefright_flacdec.so` com 106.120 bytes. O `df_self` tem 10.448 bytes. O Java pode receber tamanho zero por restrição de metadados; por isso o nativo deve ler o último bloco necessário pela ponte `crash_dump` antes da escrita e verificar todo o payload depois. O inventário textual está em [HZH4_VENDOR_LIB64.md](HZH4_VENDOR_LIB64.md).

## Limites abertos

Alterar vermagic não comprova compatibilidade. Continuam pendentes no aparelho real:

- restauração completa da `hzh4.3` sem reboot;
- imports do `kko`, `insmod`, mounts/services e comportamento do Manager;
- CFI/PAC, RKP, DEFEX e SELinux durante a etapa KernelSU;
- segunda identidade UID 0 e estabilidade do serviço inline após mounts;
- remoção de root/LKM no reboot e inventário dos arquivos remanescentes.

A implementação é orientada por pesquisa e permanece **experimental-derived**. Nenhuma fase posterior deve ser descrita como validada antes de evidência física revisável.
