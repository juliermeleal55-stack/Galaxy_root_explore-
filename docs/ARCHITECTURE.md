# Arquitetura

## Objetivo das fases 01–02

Construir uma base auditável para responder **“qual é exatamente este aparelho/imagem e qual é a evidência de suporte?”** antes de qualquer executor nativo. A fase 02 adiciona análise estática de boot e inventário ADB, sem transformar metadados em prova de vulnerabilidade.

## Camadas

### 1. Interface React + TypeScript

Responsável por navegação, formulários, visualização e exportação. Não contém offsets, endereços de kernel, payloads ou comandos privilegiados. O mesmo build roda na prévia web e dentro do WebView Android.

### 2. Domínio de compatibilidade

`src/lib/compatibility.ts` aplica estas invariantes:

1. modelo e codinome são obrigatórios para o alvo r9s;
2. SM-G990E/r9s e SM-G990B/r9q são variantes diferentes;
3. um alvo de firmware exige correspondência de `firmware` e `kernelRelease`;
4. se o alvo declarar `buildFingerprint`, ele também deve corresponder;
5. um alvo aproximado nunca vira fallback;
6. `canExecute` é sempre falso neste incremento;
7. completude do diagnóstico não significa vulnerabilidade nem compatibilidade.

O catálogo é local e datado. Isso evita mudanças remotas silenciosas e permite revisar cada decisão no diff.

### 3. Aquisição de dados

Há três entradas, todas convertidas pela mesma allowlist `sanitizeDeviceInfo`:

- **Android:** `DeviceInfoPlugin` com APIs públicas e leitura não privilegiada;
- **ADB:** script Python sem `shell=True`, sem root e com timeout;
- **Manual/importação:** JSON limitado a 512 KB na UI e somente campos conhecidos.

Campos desconhecidos são descartados. O schema não possui IMEI, serial, Android ID, contas, operadora, localização ou lista de aplicativos. O estado não é persistido em `localStorage`.

### 4. Boot Lab estático

`src/lib/boot` e `src/workers/bootAnalysis.worker.ts` processam boot.img fora da thread principal. A entrada é limitada a 128 MiB; o parser valida magic, headers v0–v4 e limites dos segmentos antes de apresentar metadados. SHA-256 usa Web Crypto e o arquivo original não é persistido.

O inventário USB usa um schema separado. O coletor Python permite apenas leitura de propriedades, identidade, SELinux e `service list`; a UI não possui API para invocar serviços. Consulte [BOOT_LAB.md](BOOT_LAB.md) para os limites de emulação e evidência.

### 5. Shell Android

Capacitor fornece somente o empacotamento e a ponte de diagnóstico. Não há biblioteca nativa de exploit, `jniLibs`, `su`, serviço em background ou receptor de boot.

Configurações relevantes:

- `allowBackup=false`;
- `usesCleartextTraffic=false`;
- nenhuma permissão privilegiada;
- nenhuma escrita de partição ou propriedade;
- bootloader ausente/ambíguo resulta em `unknown`.

A permissão `INTERNET` do template é mantida para abrir documentação externa, mas as fases 01–02 não possuem cliente de telemetria, endpoint de upload nem feed remoto automático.

## Fronteira para um futuro adaptador

Um adaptador de método não deve ser adicionado à UI antes de existir como módulo independente e revisável. O contrato mínimo planejado é:

```text
DeviceProfile
  -> ExactTargetMatcher
  -> ArtifactVerifier
  -> PreflightCheck
  -> ExplicitUserConsent
  -> MethodAdapter (ainda não implementado)
  -> StructuredResult / RecoveryGuidance
```

Requisitos mínimos:

- alvo imutável e identificado por commit/versão;
- hashes SHA-256 e tamanho para cada artefato;
- origem e licença documentadas;
- builds reproduzíveis quando tecnicamente possível;
- nenhuma atualização automática de payload;
- preflight repete todas as correspondências imediatamente antes de qualquer ação;
- ausência de dado, divergência ou erro de verificação aborta;
- logs estruturados sem identificadores únicos;
- procedimento de interrupção e recuperação definido antes do teste.

## Ameaças consideradas

| Ameaça | Controle atual |
| --- | --- |
| Perfil de outro aparelho | Correspondência exata e testes G990E × G990B |
| JSON malicioso ou excessivo | Limite de tamanho, parsing local, allowlist e limite de strings |
| Vazamento acidental de identificadores | Schema sem IMEI/serial, descarte de campos extras e sem persistência |
| Bootloader presumido desbloqueado | Estado desconhecido permanece `unknown` |
| Falsa sensação de suporte | Nenhum executor e status “em pesquisa” explícito |
| Mudança remota silenciosa | Catálogo local datado; nenhum download automático |
| Flash ou exploit acidental | Nenhuma implementação dessas operações nesta fase |

## Decisões que ainda exigem pesquisa

- formato de assinatura/verificação para futuros catálogos;
- política de atualização do app sem rebaixar a segurança do aparelho;
- estratégia de recuperação específica para cada firmware;
- integração de KernelSU/Magisk somente após compatibilidade e licenciamento estarem claros;
- critérios objetivos para promover um alvo de análise estática a testado em hardware.
