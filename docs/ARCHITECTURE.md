# Arquitetura — v0.3.11

## Objetivo

Tentativa autorizada de **root parcial temporário** para um único SM-G990E/HZH4, em uma tela mínima. O port é experimental e sem root físico validado; compatibilidade aproximada, ocultação de resultado e sucesso simulado são falhas de segurança.

## Fluxo principal

```text
Aparelho real
  -> OneClickRootPage: status e clique autorizado + app visível
  -> RootEnginePlugin.start: preflight Java independente
  -> ExploitRunner: tráfego com gate + nativeRunAll, sem staging de sud/kko
  -> DirtyFrag + patch/hook libc++
  -> dfP0 -> full clone -> grandchild -> /vendor/bin/insmod
  -> df_self -> dfr0 -> worker inline -> socket/bind/listen
  -> dfm0 -> /dev/.sud -> comando exato id + dfROOTED
  -> status partialRoot, sem Shizuku ou KernelSU
```

O app web não executa root. Não há autoexecução, overlay ou serviço Android de boot. O worker privilegiado só pode nascer depois da ação explícita; sua permanência após sair da interface não é anunciada como background validado.

## Camadas

| Camada | Responsabilidade |
| --- | --- |
| `src/App.tsx` | renderiza somente a experiência de um clique |
| `src/pages/OneClickRootPage.tsx` | botão, preflight, eventos, estado parcial e log |
| `src/plugins/rootEngine.ts` | contrato tipado do plugin e eventos |
| `RootEnginePlugin.java` | lifecycle, socket, identidade uid=0 e ponte Capacitor |
| `RootTarget.java` | modelo/kernel/Android/ABI nativos e fail-closed |
| `ExploitRunner.java` | cadeia S21 adaptada e transporte do comando exato |
| `TriggerGate.java` | liberação única do tráfego em `native_dfself_broker_trigger` |
| `AttemptJournal.java` | log contínuo e última fase em armazenamento privado |
| `RootSession.java` | estado compartilhado de foreground com `MainActivity` |
| `third_party/dfroot-s21` | fonte e artefatos upstream em commit fixado |
| `android/app/src/main/jni` | engine local, `df_self` e payload inline de tamanho fixo |
| `scripts/build_hzh4_port.py` | derivação vermagic-only reproduzível |
| `scripts/verify_s21_engine.py` | proveniência, hashes, rota ativa e política de autoboot |

Código de Boot Lab, páginas antigas e integrações inativas pode permanecer no repositório, mas não é incluído na rota ativa.

## Contrato nativo

- `getStatus`: devolve alvo, `running`, `rooted`, `partialRoot`, `rootLevel`, `kernelSuLoaded`, `shizukuInstalled` e `attemptConsumed`;
- `start`: exige consentimento e devolve apenas que a cadeia foi iniciada, ou `alreadyActive` para uma sessão uid=0 já confirmada;
- `getSavedLog`: restaura log, estado e fase da tentativa anterior;
- `rootLog`, `rootProgress` e `rootStatus`: eventos unidirecionais para a mesma tela.

`start` não representa sucesso. O worker emite `dfm0` somente depois de `bind` + `listen`, mas isso prova apenas o serviço. O Java espera `/dev/.sud`, envia o comando exato `id >/dev/dfOUT 2>&1 && [ \"$(id -u)\" = 0 ] && echo R>/dev/dfROOTED;echo D>/dev/dfD` e exige sua conclusão e `dfROOTED`. Só então declara root parcial. Uma conexão vazia é fechada e não cria `dfROOTED`. Nenhuma integração é executada depois disso na V11.

## Decisão da V11

V9/V10 dependiam de executar um `sud` dinâmico do armazenamento privado do app. Essa rota não tinha validação no HZH4 e introduzia dynamic linker, SELinux e DEFEX entre o clone e o daemon. A V11 remove esse executável da cadeia: nenhum `sud`, `ksud` ou `kko` é staged para a tentativa root-only.

O worker conserva o full clone com memória separada. Um grandchild usa `/proc/self/attr/exec` para `vendor_modprobe` e executa o `/vendor/bin/insmod` da Samsung sobre o `df_self` verificado no arquivo vendor. Depois do retorno zero, o próprio worker oferece o socket root inline. O único `execve` de comandos posteriores é o `/system/bin/sh` necessário para a identidade real e comandos solicitados, depois da etapa `df_self`.

`df_self` não é KernelSU: procura símbolos, tenta SELinux permissivo, fecha writeback do zram e reduz swappiness. Essas operações permanecem experimentais no HZH4. KernelSU e Shizuku não são carregados.

Também foi estudado chamar `finit_module` diretamente no worker para eliminar até o `insmod`. Essa alternativa **não foi adotada**: ela removeria a transição `vendor_modprobe` que o upstream identifica como necessária. A política AOSP genérica concede carregamento a domínios como `modprobe`/`ueventd`, não comprova uma exceção para `init`; a política Samsung HZH4 exata não foi recuperada. Testar esse caminho como se fosse correção seria trocar um bloqueio de exec por um possível bloqueio de `module_load` sem evidência.

### Delimitação de falhas

- `dfP0`: entrada antes do gate uid/tid/mutex;
- `dfC1`: esgotamento do full clone; `dfC2`: falha do clone do grandchild;
- `dfG0`: grandchild alcançado; `dfX0`: imediatamente antes do `execve` do `insmod`;
- `dfE1` + `dfws`: retorno negativo do `execve`;
- `dfWB`: writeback fechado pelo módulo; `dfr0`/`dfr1`: retorno do loader;
- `dfSK`/`dfBT`/`dfLI`: criação/bind/listen do socket;
- `dfm0`: serviço escutando; `id` + `dfROOTED`: identidade uid=0 comprovada.

O layout conserva `.org 1284`/`.org 1328` e a instrução restaurada adjacente ao salto final. O verificador rejeita `finit_module`, `sud_path`, probes vazios que criem root e qualquer hardcode de diretório privado.

## Boundaries de segurança

1. Sem autoexecução, receiver de boot, overlay ou download de payload.
2. Consentimento do clique verificado no plugin, não apenas na interface.
3. Executor fail-closed no Java para o aparelho/firmware/kernel exatos.
4. Uma cadeia por vez e uma tentativa consumida por boot.
5. Foreground exigido durante a ativação; `g_window_close` também aborta antes de arm/disparo e entre polls.
6. Exit code, nome de fase, pacote instalado ou marcador isolado não provam root/serviço.
7. Root parcial só após socket + comando `id` concluído + `id -u = 0` + `dfROOTED`.
8. Shizuku e KernelSU não fazem parte da rota V11; não há promoção silenciosa a root completo.
9. Log visível, contínuo e restaurável; sem endpoint de telemetria ou promessa de ocultação.
10. Assets com hash e código correspondente versionado.

## Build

Web e workers são empacotados pelo Vite. O Android usa Capacitor 8.5.3, Gradle/AGP 9.2.1, JDK 21, NDK 27.2 e CMake 3.22.1. O executor S21 produz `libexp.so`; `libkpatch.so`/`libpatch.so`/`kpatch` são copiados do snapshot upstream e cobertos por verificação de integridade/procedência. O APK é arm64-only.

## Dados e rede

O executor não baixa payloads. A única rede normal da web é o serviço de desenvolvimento do Vite; Capacitor usa um servidor local de assets. Relatórios permanecem locais. Não há endpoint de produção, analytics ou ADB iniciado pelo Android. A detecção legada do Shizuku pode permanecer no contrato de status, mas não participa da V11.

## Validação e limites

- CI: engine verifier, testes TypeScript/Python/JVM, build web e APK debug.
- Assinatura: debug enquanto não houver identidade release protegida.
- Evidência física anterior: V7 não alcançou `dfWB`/`dfr0`; V8 chegou a `native_hook_fired` e reiniciou; a captura da V9 não demonstra root; V10 não foi validada.
- Ainda não validado: V11 em hardware, carregamento do `df_self`, serviço inline, shell uid=0, eliminação do reboot ou recuperação segura em todas as fases.
- `nativeCloseWindow` restaura o hook, mas não termina um worker inline já nascido. Foreground continua obrigatório durante a ativação e background não é suporte validado.

“Compila”, “o vermagic corresponde”, “o hook disparou” e “o socket existe” não equivalem a “root validado no aparelho”.
