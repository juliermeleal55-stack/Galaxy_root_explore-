# Arquitetura — v0.3.10

## Objetivo

Tentativa autorizada de **root parcial temporário** para um único SM-G990E/HZH4, em uma tela mínima. O port é experimental e sem root físico validado; compatibilidade aproximada e sucesso simulado são falhas de segurança.

## Fluxo principal

```text
Aparelho real
  -> OneClickRootPage: status e clique autorizado + app visível
  -> RootEnginePlugin.start: preflight Java independente
  -> ExploitRunner: assets, caminho real do sud, tráfego com gate e nativeRunAll
  -> DirtyFrag + patch/hook libc++
  -> dfP0 -> full clone -> dfX0 -> execve do sud
  -> dfm0 -> /dev/.sud -> comando exato id + dfROOTED
  -> status partialRoot, sem Shizuku ou KernelSU
```

O app web não executa root: o botão é informativo e desabilitado sem Capacitor. Não há autoexecução ou serviço em background.

## Camadas

| Camada | Responsabilidade |
| --- | --- |
| `src/App.tsx` | renderiza somente a experiência de um clique |
| `src/pages/OneClickRootPage.tsx` | botão, preflight, eventos, estado parcial e log |
| `src/plugins/rootEngine.ts` | contrato tipado do plugin e eventos |
| `RootEnginePlugin.java` | lifecycle, socket, identidade uid=0 e ponte Capacitor |
| `RootTarget.java` | modelo/kernel/Android/ABI nativos e fail-closed |
| `ExploitRunner.java` | cadeia S21 adaptada, staging do sud e transporte de comando exato |
| `TriggerGate.java` | liberação única do tráfego em `native_fullclone_exec_trigger` |
| `AttemptJournal.java` | log contínuo e última fase em armazenamento privado |
| `RootSession.java` | estado compartilhado de foreground com `MainActivity` |
| `third_party/dfroot-s21` | fonte e artefatos upstream em commit fixado |
| `android/app/src/main/jni` | engine local e payload full-clone/exec de tamanho fixo |
| `scripts/build_hzh4_port.py` | derivação vermagic-only reproduzível |
| `scripts/verify_s21_engine.py` | proveniência, hashes, rota ativa e política de autoboot |

Código de Boot Lab e páginas antigas pode permanecer no repositório, mas não é incluído na interface ativa.

## Contrato nativo

- `getStatus`: devolve alvo, `running`, `rooted`, `partialRoot`, `rootLevel`, `kernelSuLoaded`, `shizukuInstalled` e `attemptConsumed`;
- `start`: exige consentimento e devolve apenas que a cadeia foi iniciada, ou `alreadyActive` para uma sessão uid=0 já confirmada;
- `getSavedLog`: restaura log, estado e fase da tentativa anterior;
- `rootLog`, `rootProgress` e `rootStatus`: eventos unidirecionais para a mesma tela.

`start` não representa sucesso. O `sud` empacotado emite `dfm0` antes de criar o socket; esse arquivo prova somente que o programa começou. O Java espera `/dev/.sud`, envia o comando exato `id >/dev/dfOUT 2>&1 && [ "$(id -u)" = 0 ] && echo R>/dev/dfROOTED;echo D>/dev/dfD` e exige sua conclusão e `dfROOTED`. Só então declara root parcial. Nenhuma integração é executada depois disso na V10.

## Decisão da V10

A V9 mudou simultaneamente o clone e o servidor. A captura fornecida termina em `native_sud_exec_trigger`, sem `dfH`, `dfX0`, `dfE1` ou `dfm0`. Isso não valida root e não localiza de forma conclusiva a falha: o hook pode não ter executado, ou o marcador pode não ter sido salvo a tempo. Não se conclui que `vfork` foi o culpado.

A V10 reduz a incógnita de forma controlada. Recupera o clone completo usado na V8, cuja execução física havia alcançado `dfH`, mas mantém a substituição do servidor inline pelo `execve` imediato do `sud`. Não há grandchild, `df_self` ou KernelSU. O pai de `init` retorna após o clone; o filho tem memória separada e executa o binário staged.

Dois marcadores delimitam a região inicial: `dfP0` é emitido antes do gate uid/tid e do mutex; `dfC1` indica que todas as tentativas de clone falharam. Nesse último caminho, o frame temporário de `ctid` é restaurado antes do retorno. `dfX0`, `dfE1` e `dfws` continuam separando chegada ao `execve` e erro retornado.

O layout conserva os limites `.org 1284`/`.org 1328`, o caminho real de 64 bytes e a instrução restaurada adjacente ao salto final. A rota ainda depende de execução do binário dinâmico e de SELinux, não validadas em HZH4. O verificador exige um único full clone/exec, rejeita `CLONE_VM`, `CLONE_VFORK` e o servidor inline, e confirma a ordem dos marcadores.

## Boundaries de segurança

1. Sem autoexecução, receiver de boot ou download de payload.
2. Consentimento do clique verificado no plugin, não apenas na interface.
3. Executor fail-closed no Java para o aparelho/firmware/kernel exatos.
4. Uma cadeia por vez e uma tentativa consumida por boot.
5. Foreground exigido antes do exploit e nas verificações; `g_window_close` também aborta o nativo antes de arm/disparo e entre polls.
6. Exit code, nome de fase ou pacote instalado não provam root/serviço.
7. Root parcial só após socket + comando `id` concluído + `id -u = 0` + `dfROOTED`; `dfm0` isolado não basta.
8. Shizuku e KernelSU não fazem parte da rota V10; não há promoção silenciosa a root completo.
9. A conclusão ocorre somente após a identidade uid=0, sem executar integrações.
10. Log visível, contínuo e restaurável; sem endpoint de telemetria.
11. Assets com hash e código correspondente versionado.

## Build

Web e workers são empacotados pelo Vite. O Android usa Capacitor 8.5.3, Gradle/AGP 9.2.1, JDK 21, NDK 27.2 e CMake 3.22.1. O executor S21 produz `libexp.so`; `libkpatch.so`/`libpatch.so`/`kpatch` são copiados do snapshot upstream e cobertos por verificação de integridade/procedência. O APK é arm64-only para não sugerir cobertura de outras arquiteturas.

## Dados e rede

O executor não baixa payloads. A única rede normal da web é o serviço de desenvolvimento do Vite; Capacitor usa um servidor local de assets. Relatórios permanecem locais. Não há endpoint de produção, analytics ou ADB iniciado pelo Android. A detecção legada do Shizuku pode permanecer no contrato de status, mas não é requisito, não aparece na tela ativa e seu script não é executado pela V10.

## Validação e limites

- CI: engine verifier, testes TypeScript/Python/JVM, build web e APK debug.
- Assinatura: debug enquanto não houver identidade release protegida.
- Evidência física atual: V8 chegou a `native_hook_fired` e reiniciou; a captura da V9 termina em `native_sud_exec_trigger`, sem marcadores posteriores ou root.
- Ainda não validado: V10 em hardware, root parcial ou completo HZH4, shell uid=0, eliminação do reboot ou recuperação segura em todas as fases.
- Após o `execve`, o `sud` externo ainda não possui cancelamento privilegiado pelo `g_window_close`; foreground continua obrigatório e background não é anunciado como suporte.

“Compila”, “o vermagic corresponde” e “o hook disparou” não equivalem a “root validado no aparelho”.
