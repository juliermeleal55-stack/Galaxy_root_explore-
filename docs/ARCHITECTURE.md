# Arquitetura — v0.3.9

## Objetivo

Tentativa autorizada de **root parcial temporário** para um único SM-G990E/HZH4, em uma tela mínima. O port é experimental e sem root físico validado; compatibilidade aproximada e sucesso simulado são falhas de segurança.

## Fluxo principal

```text
Aparelho real
  -> OneClickRootPage: status e clique autorizado + app visível
  -> RootEnginePlugin.start: preflight Java independente
  -> ExploitRunner: assets, caminho real do sud, tráfego com gate e nativeRunAll
  -> DirtyFrag + patch/hook libc++
  -> clone(CLONE_VM|CLONE_VFORK) -> dfX0 -> execve do sud
  -> dfm0 -> /dev/.sud -> comando exato id + dfROOTED
  -> Shizuku opcional -> status partialRoot, sem KernelSU
```

O app web não executa root: o botão é informativo e desabilitado sem Capacitor. Não há autoexecução ou serviço em background.

## Camadas

| Camada | Responsabilidade |
| --- | --- |
| `src/App.tsx` | renderiza somente a experiência de um clique |
| `src/pages/OneClickRootPage.tsx` | botão, preflight, eventos, estado parcial e log |
| `src/plugins/rootEngine.ts` | contrato tipado do plugin e eventos |
| `RootEnginePlugin.java` | lifecycle, socket, identidade uid=0, Shizuku e ponte Capacitor |
| `RootTarget.java` | modelo/kernel/Android/ABI nativos e fail-closed |
| `ExploitRunner.java` | cadeia S21 adaptada, staging do sud e transporte de comando exato |
| `TriggerGate.java` | liberação única do tráfego em `native_sud_exec_trigger` |
| `AttemptJournal.java` | log contínuo e última fase em armazenamento privado |
| `RootSession.java` | estado compartilhado de foreground com `MainActivity` |
| `third_party/dfroot-s21` | fonte e artefatos upstream em commit fixado |
| `android/app/src/main/jni` | engine local e payload vfork/exec de tamanho fixo |
| `scripts/build_hzh4_port.py` | derivação vermagic-only reproduzível |
| `scripts/verify_s21_engine.py` | proveniência, hashes, rota ativa e política de autoboot |

Código de Boot Lab e páginas antigas pode permanecer no repositório, mas não é incluído na interface ativa.

## Contrato nativo

- `getStatus`: devolve alvo, `running`, `rooted`, `partialRoot`, `rootLevel`, `kernelSuLoaded`, `shizukuInstalled` e `attemptConsumed`;
- `start`: exige consentimento e devolve apenas que a cadeia foi iniciada, ou `alreadyActive` para uma sessão uid=0 já confirmada;
- `getSavedLog`: restaura log, estado e fase da tentativa anterior;
- `rootLog`, `rootProgress` e `rootStatus`: eventos unidirecionais para a mesma tela.

`start` não representa sucesso. O `sud` empacotado emite `dfm0` antes de criar o socket; esse arquivo prova somente que o programa começou. O Java espera `/dev/.sud`, envia o comando exato `id >/dev/dfOUT 2>&1 && [ "$(id -u)" = 0 ] && echo R>/dev/dfROOTED;echo D>/dev/dfD` e exige sua conclusão e `dfROOTED`. Só então declara root parcial. O Shizuku é posterior e separado.

## Decisão da V9

Na V8, o desvio direto ao servidor eliminou o grandchild/`df_self`, mas o teste físico ainda reiniciou depois de `native_hook_fired`, sem `dfm0`. Portanto a V8 não corrigiu a falha e não isolou o `df_self` como causa. O intervalo comum à V7/V8 ficou entre o hook, o clone inicial, a entrada do worker e a preparação do servidor.

A V9 remove o servidor inline e o clone completo desse intervalo. O filho usa `CLONE_VM|CLONE_VFORK|SIGCHLD`, cria `dfX0` e chama imediatamente `execve` no `sud` dinâmico preparado pelo staging. O pai de `init` fica suspenso apenas até `execve`/`exit` e depois retorna pela trampolinagem restaurada. Em erro de `execve`, o filho grava o retorno negativo em `dfws` e só depois publica `dfE1`.

O Java fornece o caminho absoluto real do asset staged. O nativo valida tamanho e `X_OK`, conclui `patch_ko` e só então sobrescreve o buffer compartilhado de 64 bytes. O layout reutiliza esse buffer para o caminho, coloca padding antes da epilogagem e mantém a instrução restaurada adjacente ao salto final. `.org 1284` e `.org 1328` fixam o estágio em 1328 bytes; qualquer excesso provoca erro de endereço retrocedido no assembler.

Essa rota pressupõe que `vfork` + `execve` evite a falha comum e que o `sud` dinâmico em armazenamento privado possa executar no contexto resultante. Ambas as premissas estão **não validadas** em HZH4; SELinux/dynamic linker podem falhar depois de `dfX0`. O verificador rejeita clone completo, servidor inline, grandchild, caminho hardcoded e alterações na ordem de identidade. O controller não espera `dfr0`, não exige KernelSU Manager e não chama `loadKsu`.

## Boundaries de segurança

1. Sem autoexecução, receiver de boot ou download de payload.
2. Consentimento do clique verificado no plugin, não apenas na interface.
3. Executor fail-closed no Java para o aparelho/firmware/kernel exatos.
4. Uma cadeia por vez e uma tentativa consumida por boot.
5. Foreground exigido antes do exploit e nas verificações; `g_window_close` também aborta o nativo antes de arm/disparo e entre polls.
6. Exit code, nome de fase ou pacote instalado não provam root/serviço.
7. Root parcial só após socket + comando `id` concluído + `id -u = 0` + `dfROOTED`; `dfm0` isolado não basta.
8. KernelSU não faz parte da rota V9; não há promoção silenciosa a root completo.
9. Shizuku só recebe `start.sh` após uid=0; retorno do script não prova serviço ativo.
10. Log visível, contínuo e restaurável; sem endpoint de telemetria.
11. Assets com hash e código correspondente versionado.

## Build

Web e workers são empacotados pelo Vite. O Android usa Capacitor 8.5.3, Gradle/AGP 9.2.1, JDK 21, NDK 27.2 e CMake 3.22.1. O executor S21 produz `libexp.so`; `libkpatch.so`/`libpatch.so`/`kpatch` são copiados do snapshot upstream e cobertos por verificação de integridade/procedência. O APK é arm64-only para não sugerir cobertura de outras arquiteturas.

## Dados e rede

O executor não baixa payloads. A única rede normal da web é o serviço de desenvolvimento do Vite; Capacitor usa um servidor local de assets. Relatórios permanecem locais. Não há endpoint de produção, analytics ou ADB iniciado pelo Android. A integração Shizuku detecta um pacote já instalado e executa seu script oficial; não inclui o Shizuku no APK.

## Validação e limites

- CI: engine verifier, testes TypeScript/Python/JVM, build web e APK debug.
- Assinatura: debug enquanto não houver identidade release protegida.
- Evidência física atual: V8 chegou a `native_partial_trigger`/`native_hook_fired` e reiniciou sem `dfm0`/`dfROOTED`; sair do app em outra tentativa não foi workaround nem root.
- Ainda não validado: V9 em hardware, root parcial ou completo HZH4, shell uid=0, serviço Shizuku, eliminação do reboot ou recuperação segura em todas as fases.
- Após o `execve`, o `sud` externo ainda não possui cancelamento privilegiado pelo `g_window_close`; foreground continua obrigatório e background não é anunciado como suporte.

“Compila”, “o vermagic corresponde” e “o hook disparou” não equivalem a “root validado no aparelho”.
