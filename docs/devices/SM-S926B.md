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

**Não validado fisicamente.** Nenhum resultado de root, carregamento de módulo ou ausência de panic foi registrado para este build no aparelho alvo.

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

## Procedimento de teste controlado

1. Confirme modelo, firmware, Android, ABI e KMI no preflight. Não prossiga se qualquer campo divergir.
2. Faça backup, mantenha recuperação disponível e instale o Manager Samsung 32687.
3. Reinicie para começar com estado limpo; abra o app e mantenha em foreground.
4. Toque uma única vez em **Obter root temporário** e aguarde. Não repita no mesmo boot.
5. Considere sucesso somente se o log contiver `E2S KernelSU 32687/UAPI 5 synchronous load confirmed`, `version: 32687`, `uapi_version: 5`, `lkm: true`, `rc=0` e as duas verificações `id -u = 0`, além do estágio final. Uma mensagem parcial ou o root do DF isolado não bastam.
6. Se houver falha ou reboot, reabra o app e preserve o log restaurado. Um reboot sem os markers finais não é root e não identifica sozinho a causa.

## Recuperação

Reinicie para limpar o estado temporário. Arquivos de suporte em `/data/adb` podem permanecer e devem ser revisados/removidos pelo usuário se necessário. O app não grava boot, AP ou vbmeta.
