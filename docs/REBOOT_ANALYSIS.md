# Análise do reboot — HZH4 V12 (`hzh4.2`–`hzh4.8`)

Documento de investigação estática, gerado em 28/12/2026. Revê `exp_hzh4.c`,
`libbase_hzh4.S`, `ExploitRunner.java`, `RootEnginePlugin.java`, os scripts de
assets e o próprio `df_self` (`.init.text` desassemblado). **Nenhuma causa aqui
é comprovada fisicamente**; o objetivo é reduzir o conjunto de hipóteses e
apontar a evidência que falta. O repo já registra que o último checkpoint não
identifica a causa; este documento não repete essa conclusão, ele a detalha.

## 1. O que a evidência física tem em comum

Todos os reboots aconteceram **depois** de o `df_self` ter sido carregado e de o
UID 0 ter sido obtido. Os últimos checkpoints variam muito:

| Revisão | Último checkpoint | Onde parou |
| --- | --- | --- |
| `hzh4.2` | `native_cleanup` | reboot ao entrar no cleanup, sem restauração |
| `hzh4.3` | `native_restore_trampoline_verified` | reboot na quiescência de 250 ms |
| `hzh4.4` | `java_root_confirmed` | reboot antes de `java_root_channel_ready` |
| `hzh4.5` | gate `/dev/dfWB` | reboot após o gate, sem cleanup |
| `hzh4.6` | `java_dfself_selinux` | tela azul, reset manual (`MP/PINRESET`) |
| `hzh4.7` | `native_restore_trampoline_verified` | reboot antes de `native_restore_quiesced` |
| `hzh4.8` | `java_dfself_swappiness` | reboot após o checkpoint de swappiness |

Como o ponto de falha muda com a ordem das fases, **a causa não é uma fase
específica**. O que permanece constante em todas:

1. `df_self` carregado e tendo escrito em `selinux_state`/`selinux_enforcing`,
   `/proc/sys/vm/swappiness` e em `writeback_limit` do zram0/zram1;
2. page cache de `/system/lib64/libbase.so`, `/apex/.../crash_dump64` e
   `/vendor/lib64/libstagefright_flacdec.so` modificado pelo primitivo DirtyFrag;
3. o hook de `android::base::StringPrintf` armado em algum momento da janela.

## 2. Achados de código, em ordem de plausibilidade

### 2.1 `df_self` devolve 0 em vários caminhos de falha

No `init_module` do módulo, o scan de kallsyms tem duas passagens. Se as duas
falham, o código faz `printk("dfs: kln scan missed both passes")` e cai no
epílogo com `mov w0, wzr; ret` — ou seja, **rc = 0**. O mesmo acontece quando:

- `kallsyms_lookup_name("selinux_state")` devolve `NULL` (`cbz → epílogo`);
- `filp_open`, `kernel_write` ou `filp_close` não resolvem (`cbz → epílogo`);
- o primeiro write de zram não ocorreu (`cbz w23 → epílogo`).

Além disso, o módulo **não verifica o efeito** das escritas: grava `0` em
`selinux_enforcing` e imprime `dfs: permissive set` independentemente do retorno
do `kernel_write`; o mesmo para `dfs: swappiness 0` e `dfs: wb closed`.

Consequência: `insmod` rc = 0 **não** prova que as mitigações foram aplicadas.
O app só descobre isso nos gates (`SELinux 0`, `swappiness 0`, `/dev/dfWB`).
Nas `hzh4.6`/`hzh4.8` os gates de fato leram os valores esperados, então esse
caminho de falha **não** explica aqueles reboots — mas é um defeito real que
precisa ser coberto por teste/verificação.

### 2.2 Símbolos resolvidos por scan, sem validação de base

O módulo localiza `kallsyms_lookup_name` varrendo duas faixas de memória e
depois resolve `selinux_state`, `selinux_enforcing`, `filp_open`,
`kernel_write`, `filp_close`. O log `dfs: kln @ %lx (text-base %lx, delta %ld)`
traz o endereço e o delta, mas **o app apenas conta as linhas `dfs:`**; ele não
compara o `delta` nem o text-base com o valor esperado para o HZH4.

Se o scan tiver falso positivo, o módulo grava em endereços errados. Isso
produz corrupção de memória kernel que pode panicar **tarde**, de forma
aparentemente aleatória — o que é compatível com a dispersão dos checkpoints.

### 2.3 Colateral do primitivo DirtyFrag

O primitivo escreve 16 bytes por bloco via `splice` → UDP ESP. O medidor de
`"stray"` (`g_round0_bad`) compara somente o **readback do arquivo alvo**
(crash_dump, vendor, libbase). Ele não detecta escrita que tenha caído fora do
alvo, nem corrupção de estruturas kernel adjacentes ao buffer usado pelo
primite. Foram 653 blocos no vendor, 82 no crash_dump e 73 no libbase; uma
única escrita perdida pode deixar o kernel inconsistente e panicar depois.

### 2.4 Page cache de `/system/lib64/libbase.so` modificado

Enquanto a página modificada está em cache, a execução não é verificada. Quando
a página é re-lida do block device (pressão de memória, ou o próprio
`fadvise_drop`), um mecanismo de integridade pode acusar a divergência. O repo
já lista dm-verity/RKP/DEFEX como não validados. O `fadvise_drop` do
`crash_dump64` força a re-leitura de um arquivo modificado e é um candidato a
gatilho; na `hzh4.7` o reboot ocorreu antes dele, mas a re-leitura pode
acontecer por pressão de memória.

### 2.5 Ciclo de vida do worker/estágio

O doc registra que restaurar o código sem retirar o worker do estágio pode
destruir o daemon. Nas `hzh4.5`+ o worker faz `execve` e sai de `libbase`, então
isso **não** explica os reboots atuais.

## 3. O que mudar, em ordem de impacto

1. **Capturar o panic.** Hoje o app não lê `/sys/fs/pstore/console-ramoops*`,
   `/proc/last_kmsg` nem o `lastkmsg` do bugreport. Sem o call trace, a causa
   não pode ser confirmada. É a alteração mais importante e a única que separa
   as hipóteses 2.2/2.3/2.4.
2. **Validar o `dfs: kln @`** no app (text-base/delta) e abortar se não
   corresponder ao HZH4, em vez de só contar linhas `dfs:`.
3. **Não tratar rc = 0 do `df_self` como sucesso**: exigir os gates antes de
   qualquer declaração e, idealmente, fazer o módulo devolver erro quando o
   scan ou as escritas falharem (o KO é fixado por hash; a verificação tem de ser
   no app enquanto o binário não for recompilado).
4. **Reduzir a superfície do módulo** (SELinux/swappiness/writeback só quando
   necessário) e conferir o efeito dentro do próprio módulo.
5. **Investigar verity/RKP/DEFEX** explicitamente (`ro.boot.verifiedbootstate`,
   estado do dm-verity, comportamento do `fadvise_drop`).

## 4. Como confirmar no aparelho

- `adb bugreport` (o repo já usou; o `lastkmsg` veio sem call trace na `hzh4.6`,
  então convém repetir e procurar também por `pstore`/`ramoops`).
- Depois do reboot, tentar ler diretamente: `/sys/fs/pstore/console-ramoops-0`,
  `/sys/fs/pstore/console-ramoops`, `/proc/last_kmsg`. O SELinux pode negar sem
  root; nesse caso, o bugreport é o caminho.
- Comparar o `delta` do `dfs: kln @` com o text-base conhecido do HZH4 em cada
  tentativa, e registrar o valor no journal (hoje ele só aparece no log).

## 5. Limite desta análise

É análise estática de código e de um módulo desassemblado. Ela identifica
mecanismos e descarta alguns, mas **não prova causa**. A confirmação depende de
evidência recuperável do aparelho, conforme a seção 4.

## 6. Correções aplicadas (28/12/2026)

As correções abaixo foram aplicadas no código. Nenhuma delas é uma causa
comprovada do reboot; elas eliminam os defeitos encontrados e tornam a causa
confirmável.

| Defeito | Correção | Onde |
| --- | --- | --- |
| `df_self` rc=0 em caminhos de falha | O app passa a exigir o trace do módulo: linha `dfs: kln @`, ausência de `dfs: kln scan missed both passes` e as três alegações (`permissive set`, `swappiness 0`, `wb closed`). Sem isso, a cadeia falha antes dos gates | `DfSelfEvidence.java`, `ExploitRunner.verifyRootEnvironment` |
| Alegações sem prova de efeito | As alegações são parses e registradas, mas **não** substituem os gates; os gates de SELinux/swappiness/`dfWB` continuam obrigatórios | `ExploitRunner.verifyRootEnvironment` |
| `delta`/text-base não validados | Parser dedicado valida a linha `dfs: kln @` (endereço no range de texto do kernel e `delta == kln + 0x3ff0000000`, a fórmula do módulo fixado) | `DfSelfEvidence.java` + teste `DfSelfEvidenceTest.java` |
| Stray/colateral não detectado | Guard band de um bloco antes/depois de cada região gravada (crash_dump, libbase, trampoline) e logo após o payload vendor; qualquer alteração alimenta o medidor da rodada 0 | `exp_hzh4.c` (`guard_band_snapshot`, `patch_ko`) |
| Panic não capturado | `recoverPanicEvidence()` lê pstore/`last_kmsg` no arranque do app (best-effort) e `scripts/collect_panic.py` coleta via ADB, o caminho confiável | `ExploitRunner`, `RootEnginePlugin`, `scripts/collect_panic.py` |
| CI inconsistente | O rollback para `0.3.17-experimental` deixou `package-lock.json` e `verify_s21_engine.py` esperando `0.3.17-stable`; alinhados | `package-lock.json`, `scripts/verify_s21_engine.py` |

O KO `df_self` é fixado por hash e continua devolvendo 0 nos caminhos de falha;
a correção é no app, que não confia mais nesse rc. Para mudar o comportamento
do próprio módulo seria necessário recompilar e recheckar o hash, o que não foi
feito.
