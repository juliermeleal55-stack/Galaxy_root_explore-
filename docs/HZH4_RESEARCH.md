# Port experimental HZH4 — SM-G990E / Android 16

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

A captura fornecida mostra o DFRoot genérico 4.7 encerrando com `Unsupported kernel 5.4 android 11`. Isso é rejeição do loader genérico, não evidência de que um port específico seja impossível.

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

A leitura do pacote público HZH4 exato recuperou um boot header v3, o `zImage` de 29.473.280 bytes e um ELF com 131.910 símbolos, no release `5.4.242-32179049-abG990EXXSOHZH4`. Os **5/5 imports do bootstrap e 139/139 imports do KernelSU** foram encontrados, sem `MISSING`. O inventário textual está em [HZH4_KERNEL_INVENTORY.md](HZH4_KERNEL_INVENTORY.md). Presença de símbolo não comprova assinatura/ABI, endereço em runtime ou comportamento de CFI/DEFEX/RKP.

O seletor nativo exige **Android 16 + kernel 5.4** e não faz fallback para outra versão do Android. O Java mantém o alvo HZH4 completo e rejeita GYI3, outros kernels, r9q e demais modelos.

### Alvo vendor confirmado na imagem HZH4

A tentativa 0.3.2 mostrou que o Java recebe `0B` ao consultar os caminhos vendor. Uma inspeção read-only da imagem pública exata `G990EXXSOHZH4_ZTO` confirmou que isso não significa arquivo vazio ou ausente. O inventário textual está em [HZH4_VENDOR_LIB64.md](HZH4_VENDOR_LIB64.md), sem blobs proprietários.

O alvo inicial agora é `/vendor/lib64/libstagefright_flacdec.so`, com **106.120 bytes** no HZH4, suficiente para o `df_self` de 10.448 bytes e usado como codec sob demanda. Os fallbacks antigos não são apropriados: `libbinderdebug.so` não aparece no inventário e `libstagefrighthw.so` tem somente 11.512 bytes.

Um tamanho não zero divergente é rejeitado no Java. Quando o `stat` do app é ocultado por SELinux, o nativo usa a ponte `crash_dump` para ler o último bloco esperado antes de qualquer escrita no vendor. Ausência, permissão negada ou arquivo menor interrompe a cadeia. Após o patch, todos os blocos do KO precisam ser confirmados por readback; cinco rodadas sem verificação limpa agora são falha, não autorização para carregar um módulo parcial.

## Limites que continuam abertos

Mudar `vermagic` **não prova compatibilidade**. A presença dos imports no kernel exato reduz a incerteza de resolução, mas a inspeção e a tentativa física ainda não estabeleceram:

- ABI e layouts dos símbolos importados, apesar de todos estarem presentes no inventário;
- layouts de estruturas, CFI/PAC, RKP, DEFEX e comportamento SELinux do HZH4;
- confiabilidade do DirtyFrag e adequação integral do alvo vendor nesta build;
- se o daemon uid=0, o carregamento do `kko`, mounts e serviços completarão sem panic/reboot.

O app, portanto, identifica o resultado como **experimental derivado, com tentativa física e reboot, mas sem root validado**. Uma falha de `insmod`, símbolo ausente ou reboot é um resultado possível; nenhum sucesso é presumido.

## Evidência recuperada do reboot

A 0.3.3 avançou além da antiga falha de seleção vendor, mas terminou em reboot sem log persistente. A 0.3.4 adicionou `hzh4-attempt.log`, no armazenamento privado direct-boot do app, com anexação contínua, flush, sincronização periódica e `fsync` nos checkpoints. O diário tem limite de 2 MiB, não contém comandos de execução e não faz rede. A restauração após reboot funcionou no aparelho.

O log físico recuperado mostrou:

- patches do `df_self` no FLAC: **0/653 blocos ruins**;
- shellcode `libc++`: **0/83 blocos ruins** e trampoline: **0/1 bloco ruim**;
- último marcador do log completo: `native_stray_check`;
- nenhum `stray meter`, `triggering`, marcador `/dev/df*`, daemon, `id`, KernelSU ou cleanup posterior.

Portanto, a tentativa não chegou ao `insmod` do KernelSU. O snapshot de fase da 0.3.4 ficou atrás do log em `vendor_target_selected`, coerente com a substituição por `rename` sem durabilidade garantida no reboot; o log completo é a evidência mais recente.

Havia também uma janela no controlador: o tráfego de propriedades começava antes de `nativeRunAll`. Depois que o hook do `libc++` é armado, esse tráfego pode acionar o carregamento antes do `insmod` explícito. Isso é uma possibilidade sustentada pelo código, não uma causa comprovada. Instabilidade de page-cache/stray write ou outra falha nativa dentro da espera continuam possíveis.

A 0.3.5 faz três alterações delimitadas:

1. `TriggerGate` aceita somente o checkpoint exato `native_df_self_insmod` e libera o tráfego uma única vez; fases parecidas são rejeitadas por testes JVM.
2. O nativo grava a contagem stray antes da espera, emite `native_settle_hook` e consulta seis marcadores a cada 10 ms durante os 500 ms, para distinguir carregamento antecipado de ausência de módulo.
3. O snapshot de fase é regravado no mesmo inode com `fsync`, sem trocar o mecanismo já validado do log completo.

Nenhum offset, import, layout, módulo ou guarda de firmware foi alterado por suposição na 0.3.5.

O teste físico da 0.3.5 confirmou o snapshot no mesmo inode, mas ainda terminou em reboot. O final recuperado foi `stray meter: 0 round-0 bad blocks` seguido de `native_settle_hook`; não apareceram `early marker`, resumo da espera, `triggering`, daemon ou KernelSU. O tráfego de propriedades do app estava bloqueado nesse intervalo. Isso não exclui uma chamada externa ao hook nem uma falha de cache: a primeira consulta ocorria somente após 10 ms e os marcadores do shellcode são criados depois de suas primeiras instruções.

A 0.3.6 separa `prepare_hook` de `arm_hook`. O shellcode e o trampolim original são preparados sem instalar o branch; a espera de 500 ms ocorre em `native_settle_pages`, com o trampolim desarmado. Qualquer marcador `/dev/df*` encontrado ao final dessa janela provoca abort. Depois, `native_arm_hook` instala o trampolim, `native_hook_armed` confirma o readback e o disparo ocorre sem outro sleep. Uma falha antes da ativação também restaura o shellcode original.

Assim, reboot em `native_settle_pages` aponta para a preparação/cache sem hook ativo; reboot em `native_arm_hook` ou `native_hook_armed` delimita a ativação. Os bytes dos módulos, o shellcode e os offsets dinâmicos não foram alterados.

Na 0.3.6, a espera desarmada terminou com todos os marcadores em zero, o trampolim foi armado e verificado, e o log avançou por `native_hook_armed` e `native_df_self_insmod` até `libc++: mutex acquired`. O aparelho ainda reiniciou. O marcador `/dev/df` comprova execução do hook e criação do mutex, não conclusão do `insmod`; não houve confirmação de `df_self`, daemon ou KernelSU.

A leitura anterior aguardava 10 ms antes da primeira consulta e incluía marcadores legados que o shellcode atual não emite. A 0.3.7 consulta imediatamente, usa 1 ms nos primeiros 250 ms e transforma os seis marcadores reais (`df`, `dfH`, `dfWB`, `dfr0`, `dfr1` e `dfm0`) em checkpoints com `fsync` e prioridade monotônica. `dfr1` aborta depois de registrar a rodada completa. Nenhum byte do shellcode, dos módulos ou dos offsets foi mudado nessa revisão; o objetivo é distinguir a região pós-mutex antes de alterar `clone` ou a inicialização do módulo.

O teste físico da 0.3.7 confirmou verificação limpa, stray zero, trampolim `0/1 bad` e `native_hook_fired`. Não sobreviveram `dfWB`, `dfr0`, `dfr1` ou `dfm0`. A execução do hook está provada; writeback, `insmod`, daemon, KernelSU e root não estão. A prioridade monotônica também impede interpretar a ausência de um checkpoint `native_hook_mutex` posterior como prova de que `/dev/df` não existiu.

A 0.3.8 é uma ablação funcional parcial, não mais apenas diagnóstico. No worker, `b start_server` substitui `mov x0, #SIGCHLD` e entra diretamente no servidor uid=0. As duas instruções ocupam quatro bytes, mantendo o payload em 1328 bytes e preservando os offsets internos. O grandchild e o `insmod` do `df_self` deixam de executar; o clone inicial e o worker continuam. O controlador passa a exigir `dfm0` + probe sem fork + `dfROOTED`, tenta `id` separadamente e não carrega KernelSU.

Essa alteração testa a região pós-hook sem atribuir a causa ao `df_self` antecipadamente. Sem o módulo, SELinux pode continuar enforcing e impedir socket ou shell. Se o pacote Shizuku estiver instalado, o `start.sh` oficial é tentado somente após o probe uid=0; instalação ou retorno do script não comprova serviço ativo.

O teste físico da 0.3.8 mostrou que essa ablação **não corrigiu o reboot**. Uma tentativa completa passou por `native_partial_trigger` e `native_hook_fired` e reiniciou sem `dfm0`, `dfROOTED`, shell ou Shizuku. Outra tentativa foi interrompida ao sair do app e falhou durante patching/restauração, sem reboot e sem root; isso não é workaround. O intervalo comum à V7/V8 passa a ser o clone inicial, a entrada do worker e a preparação do servidor, sem evidência para culpar especificamente o `df_self`.

A 0.3.9 é a próxima tentativa funcional. Ela remove o clone completo e o servidor inline: um filho `CLONE_VM|CLONE_VFORK|SIGCHLD` cria `dfX0` e executa imediatamente o `sud` standalone staged. O pai de `init` é liberado no `execve`/`exit`. O caminho vem do pacote real, reutiliza o buffer de 64 bytes depois de `patch_ko`, e o estágio permanece com 1328 bytes por `.org 1284`/`.org 1328`, com falha do assembler se esses limites forem excedidos.

Falha de `execve` grava o retorno negativo em `dfws` antes de `dfE1`. Como o `sud` cria `dfm0` antes do `bind`, o controlador espera `/dev/.sud` e envia um comando exato de 81 bytes que preserva `id`, testa `id -u = 0`, cria `dfROOTED` somente nesse caso e sempre tenta marcar `dfD`. O probe vazio da V8 foi removido da rota ativa porque não é compatível com esse daemon e não cria `dfROOTED`.

Essa mudança ainda é hipótese: `vfork`, execução de binário dinâmico em armazenamento privado, SELinux e dynamic linker não foram validados no HZH4. O cancelamento nativo agora consulta `g_window_close` antes de patch/arm/disparo e durante os polls, mas ainda não termina um `sud` externo depois que ele nasce. Não há declaração de panic corrigido, root obtido, ocultação ou background validado.

A captura física fornecida para a 0.3.9 termina em `native_sud_exec_trigger`, sem `native_hook_fired`, `dfP0` (ainda inexistente nessa versão), `dfX0`, `dfE1` ou `dfm0`. Não há root demonstrado. A imagem sozinha não informa se houve reboot nem diferencia hook não executado de marcador não capturado; portanto não prova que `vfork` tenha sido alcançado ou seja o culpado.

A 0.3.10 volta deliberadamente ao full clone da 0.3.8, que havia alcançado `dfH`, e mantém somente a saída por `execve` do `sud`. Assim, a V10 não repete a mudança dupla clone+servidor da V9. O payload ganha `dfP0` antes do gate uid/tid/mutex e `dfC1` quando todas as tentativas de clone falham. O frame de `ctid` é restaurado nesse erro. Nenhum offset, módulo ou guarda de firmware é alterado. A V10 não recebeu validação física.

### Revisão arquitetural para a 0.3.11

A revisão do upstream e da [issue IonStack #3](https://github.com/kurtulusakyuz/IonStack_S21/issues/3) mostrou um resultado importante: o sucesso comunitário no SM-G990E/GYI3 utilizou `dfWB`, retorno do `df_self` e o servidor inline. Esse log não valida o HZH4 e não valida o `sud` standalone. O `libcxx.S` upstream atual mantém full clone, grandchild com `/vendor/bin/insmod`, transição `vendor_modprobe` e servidor no próprio worker. O `df_self` é um segundo estágio pequeno de SELinux/zram, não KernelSU.

Também foi considerado um loader novo por `finit_module` direto no worker. Ele não foi implementado como tentativa física porque elimina a transição `vendor_modprobe` que o upstream marca como necessária. A política AOSP genérica dá `sys_module`/`module_load` a domínios de carregamento, mas não comprova essa permissão para `init` no HZH4. Sem a política Samsung exata, essa rota trocaria o possível bloqueio DEFEX de `exec` por um possível bloqueio SELinux de módulo, sem vantagem demonstrada.

A 0.3.11 adota uma arquitetura diferente da V9/V10: nenhum `sud`, `ksud` ou `kko` privado é staged pela cadeia root-only. O grandchild executa apenas o `/vendor/bin/insmod` Samsung sobre o `df_self` verificado; após `dfr0`, o próprio worker faz `socket`/`bind`/`listen` e atende `/dev/.sud`. O shell Samsung só é usado para comandos depois dessa etapa. Não há segundo `execve` para iniciar daemon, nem KernelSU/Shizuku.

Isso não é apresentado como exploit novo nem como repetição cega da V7. A V11 conserva as correções posteriores de gate, espera com trampolim desarmado, readback e diário, e acrescenta limites que a V7 não possuía: `dfC2` para o clone do grandchild, `dfG0` antes da transição, `dfX0` antes do `execve`, `dfE1` com `errno`, e `dfSK`/`dfBT`/`dfLI` para o serviço. `dfm0` só aparece depois de `listen`. Probes vazios não criam mais `dfROOTED`; a identidade continua exigindo `id`, `id -u = 0` e conclusão do comando.

Nenhum offset, endereço de símbolo, byte do `df_self`, comportamento de zram/DEFEX ou guarda de firmware é alterado por suposição. A V11 ainda pode reiniciar na mesma região da V7 e não há afirmação de correção, root ou operação em background.

## Validação física necessária

1. Backup e recuperação disponíveis; instalar somente o APK V11 cuja CI passou. Shizuku e KernelSU Manager não são necessários.
2. Conferir o preflight HZH4, manter o app aberto e fazer uma única tentativa de root parcial.
3. Preservar o log completo, incluindo `native_dfself_broker_trigger`, `dfP0`, `dfH`, `dfC1`, `dfC2`, `dfG0`, `dfX0`, `dfE1`/`dfws`, `dfWB`, `dfr0`/`dfr1`, `dfSK`/`dfBT`/`dfLI`, `dfm0`, socket, `id` e `dfROOTED`.
4. Registrar o resultado físico exato: reboot, app fechado/travado, tentativa parada ou erro sem reboot. Se reiniciar, reabrir somente para capturar o log, sem nova tentativa.
5. Sem `dfP0`, investigar entrada/trampolim; com `dfC1`/`dfC2`, separar os clones; com `dfE1`, usar o `errno`; com `dfX0` e sem `dfr0`, investigar loader/módulo sem alterar offsets por impulso; com `dfr0` e sem `dfm0`, usar os marcadores de socket.
6. Após reboot, confirmar que o worker saiu e verificar arquivos remanescentes. A V11 não executa Shizuku nem implanta KernelSU em `/data/adb`; os logs privados permanecem intencionalmente.

Até essa evidência existir, o projeto não afirma que HZH4 foi rooteado, que qualquer integração foi iniciada, que o root é oculto nem que o port é seguro.
