# Arquitetura — v0.3.0

## Objetivo

Executor temporário autorizado para um único SM-G990E/GYI3, com diagnóstico e Payload Lab ao redor. Compatibilidade aproximada e sucesso simulado são falhas de segurança.

## Fluxo principal

```text
Aparelho real
  -> DeviceInfoPlugin / relatório ADB sanitizado
  -> preflight TypeScript (orientação)
  -> RootPage: consentimento + app visível
  -> RootEnginePlugin.start
  -> RootTarget: validação nativa independente
  -> ExploitRunner / df_self / df_sh
  -> daemon root + id
  -> KernelSU + montagens + serviços
  -> statusRoot por poll
```

O app web executa apenas o diagnóstico e o Boot Lab. O botão de root é informativo e desabilitado sem Capacitor.

## Camadas

| Camada | Responsabilidade |
| --- | --- |
| `src/App.tsx` | dispositivo, relatório, navegação e shell de cinco destinos |
| `src/pages/RootPage.tsx` | consentimento, preflight, eventos de progresso e status |
| `src/plugins/rootEngine.ts` | contrato tipado do plugin e eventos |
| `src/data/methods.ts` | evidência pública, alvo exato e limites das rotas |
| `src/lib/compatibility.ts` | gates web fail-closed |
| `src/lib/boot/` | parsing local e análise estática de boot v0–v4 |
| `RootEnginePlugin.java` | lifecycle, controller, foreground e ponte Capacitor |
| `RootTarget.java` | modelo/kernel/Android/ABI/gerenciador nativos |
| `ExploitRunner.java` | cadeia S21 adaptada, polls e janela de patches |
| `RootSession.java` | estado compartilhado de foreground com `MainActivity` |
| `third_party/dfroot-s21` | C/assembly/CMake upstream em commit fixado |
| `scripts/verify_s21_engine.py` | proveniência, hashes e política de autoboot |

## Contrato nativo

- `preflightRoot`: devolve alvo, `ready`, razões e gerenciador;
- `startRoot`: exige consentimento e devolve apenas que a cadeia foi iniciada;
- `statusRoot`: expõe `running`, `rooted`, `kernelSuLoaded`, `attemptConsumed` e `foreground`;
- `cancelRoot`: impede que uma cadeia ainda não iniciada execute;
- `rootProgress`: evento unidirecional com estágio e log sanitizado.

`startRoot` não representa sucesso. A UI depende de `statusRoot` e de marcadores reais de daemon/root/módulo.

## Boundaries de segurança

1. Sem autoexecução, receiver de boot ou download de payload.
2. Consentimento verificado no plugin, não apenas na checkbox.
3. Executor fail-closed no Java, mesmo se a web for modificada.
4. Uma cadeia por vez e uma tentativa consumida por boot.
5. Foreground exigido antes do exploit e antes do LKM.
6. Exit code isolado não prova root; são necessários marcadores de conteúdo.
7. Buffer de comando limitado: comandos longos sem poll autoritativo são rejeitados.
8. Root ativo só com daemon/root e KernelSU confirmados.
9. Log visível ao usuário; sem endpoint de telemetria.
10. Assets com hash e código correspondente versionado.

## Build

Web e workers são empacotados pelo Vite. O Android usa Capacitor 8.5.3, Gradle/AGP 9.2.1, JDK 21, NDK 27.2 e CMake 3.22.1. O executor S21 produz `libexp.so`; `libkpatch.so`/`libpatch.so`/`kpatch` são copiados do snapshot upstream e cobertos por verificação de integridade/procedência. O APK é arm64-only para não sugerir cobertura de outras arquiteturas.

## Dados e rede

O executor não baixa payloads. A única rede normal da web é o serviço de desenvolvimento do Vite; Capacitor usa um servidor local de assets. Boot Lab e relatórios permanecem locais. Não há endpoint de produção, analytics ou ADB iniciado pelo Android.

## Validação e limites

- CI: engine verifier, 29 testes TypeScript, 6 Python, 8 JVM, build web e APK debug.
- Assinatura: debug enquanto não houver identidade release protegida.
- Não executado pelo projeto: root em hardware físico, recuperação após falha real e compatibilidade com HZH4.

“Compila” e “há relato comunitário” não equivalem a “root validado no aparelho”.
