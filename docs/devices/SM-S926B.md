# SM-S926B / Galaxy S24+ / EZIF

## Perfil deste prerelease

| Campo | Valor |
| --- | --- |
| Modelo | `SM-S926B` |
| Codinome | `e2s` |
| Aparelho | Galaxy S24+ |
| Firmware incremental | `S926BXXUHEZIF` |
| Android | 17 / API 37 |
| KMI informado | `6.1.162-android14-11` |
| ABI | `arm64-v8a` |
| SoC | Exynos 2400 (`s5e9945`) |
| Manager observado/exigido | KernelSU Samsung `32687` |
| Bootloader | Bloqueado; este app não o desbloqueia |

## Estado de validação

**Teste físico realizado em 25/10/2026: FALHOU antes do root.** O resultado observado no aparelho alvo foi:

```text
patched 1312 bytes to .../crash_dump64
79/82 bad (round 4)
patch #1 failed: -1
DirtyFrag rc=3
```

O readback não confirmou a primitiva de escrita no page cache. A cadeia não chegou ao patch #2, `df_self`, `libc++`, deploy, `ksud`, `kko` ou KernelSU; não houve `id -u = 0` nem root parcial. Este é um resultado negativo da rota DirtyFrag atual, não uma prova de que todo método possível seja impossível no aparelho.

Também não foram obtidos/verificados localmente:

- o kernel EZIF completo e seu `Module.symvers`;
- o sufixo completo de `uname -r`, que por isso é lido em runtime em vez de inventado;
- um inventário vendor EZIF completo;
- uma auditoria de todos os imports, layouts, CFI, DEFEX, RKP e SELinux.

A lista pública de arquivos proprietários EZIF não é tratada como inventário completo do vendor.

## Referências e limites das referências

- O perfil público `S926BXXUHEZIF_EUX_OXM` identifica Android 17, `s5e9945`, bootloader bloqueado e patch `2026-09-05`.
- Documentação E2S para `S926BXXUEDZDR` refere-se a Android 16 e kernel 6.1.157; não é evidência de compatibilidade EZIF.
- O `ksud`/módulo `android14-6.1` vem da linha Samsung 32687/UAPI 5, mas a origem compatível com outro kernel não prova imports ou segurança neste kernel.
- O `df_self` original usa `6.1.166-dirty`; somente sua metadata `vermagic` é adaptada em memória para o release real do aparelho. Nenhuma instrução ou offset de exploit é alterado aleatoriamente.
- Relatórios upstream de S24 Ultra com o mesmo KMI também terminam na verificação do patch #1: [issue #44](https://github.com/mitschud/DirtyFrag/issues/44) e [issue #85](https://github.com/mitschud/DirtyFrag/issues/85). O upstream removeu `android14-6.1` de uma release por mitigação acidental; isso é contexto, não uma autorização para generalizar outros modelos.
- Há também um registro de S24+ `e2s` com `CBC primitive NO-OP` em 6.1.157; é outra variante/firmware e não foi usado para ampliar o alvo deste build.

## Procedimento de teste controlado

1. Confirme modelo, firmware, Android, ABI e KMI no preflight. Não prossiga se qualquer campo divergir.
2. Faça backup, mantenha recuperação disponível e instale o Manager Samsung 32687.
3. Reinicie para começar com estado limpo; abra o app e mantenha em foreground.
4. Toque uma única vez em **Obter root temporário** e aguarde. Não repita no mesmo boot.
5. Considere sucesso somente se o log contiver `E2S KernelSU 32687/UAPI 5 synchronous load confirmed`, `version: 32687`, `uapi_version: 5`, `lkm: true`, `rc=0` e as duas verificações `id -u = 0`, além do estágio final. Uma mensagem parcial ou o root do DF isolado não bastam.
6. Se houver falha ou reboot, reabra o app e preserve o log restaurado. Um reboot sem os markers finais não é root e não identifica sozinho a causa.

No teste registrado acima, a falha ocorreu no patch #1; não prossiga interpretando-a como problema de KernelSU. Uma nova tentativa só deve ser apresentada como correção se houver uma abordagem diferente e evidência física nova.

## Recuperação

Reinicie para limpar o estado temporário. Arquivos de suporte em `/data/adb` podem permanecer e devem ser revisados/removidos pelo usuário se necessário. O app não grava boot, AP ou vbmeta.
