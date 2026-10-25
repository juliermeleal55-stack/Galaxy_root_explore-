# Roadmap

O progresso descreve código integrado, não garantia de root. Cada fase preserva diagnóstico, fail-closed e uso autorizado.

## Fase 01 — Diagnóstico: concluída

- leitura nativa Android e importação ADB sanitizada;
- identidade Exynos/Snapdragon e fail-closed;
- privacidade sem analytics/telemetria;
- política de bootloader e magisk manual separado.

## Fase 02 — Payload Lab: concluída

- boot images v0–v4 em worker com limites;
- parser estrutural independente e testes adversariais;
- inventário de payloads/serviços USB autorizados;
- coletor ADB sanitizado;
- relatório local versionado.

## Fase 03 — Executor temporário: integração experimental

- [x] interface mínima de um clique, sem páginas internas;
- [x] port S21 fixado em submodule e proveniente de código auditável;
- [x] preflight nativo para SM-G990E/r9s/HZH4/kernel/Android/ABI;
- [x] consentimento, foreground e uma tentativa por boot;
- [x] daemon root, `id`, KernelSU, montagens e serviços com logs;
- [x] hashes críticos e verificação de assets/autoboot;
- [x] build nativo integrado à CI;
- [x] derivação HZH4 reproduzível, seleção Android 16 exata e guarda de tamanho vendor;
- [ ] validação física do projeto em SM-G990E/HZH4;
- [ ] evidência de reboot, limpeza e recuperação;
- [ ] relatório sanitizado de uma tentativa real.

HZH4/Android 16 está no escopo como tentativa experimental derivada; sucesso e segurança continuam não validados.

## Fase 04 — Endurecimento

- assinatura release com identidade protegida e procedimento de atualização;
- testes instrumentados de lifecycle, cancelamento e app em background;
- verificação de integridade dos binários também em runtime;
- política explícita de limpeza de `/data/adb` com consentimento separado;
- auditoria independente do chain e dos módulos;
- comparação de kernel logs sanitizados antes/depois.

## Fase 05 — Novos alvos, somente com evidência

- port específico por firmware e artefatos reproduzíveis;
- revisão DEFEX/RKP/CFI e regressões em hardware;
- aceitação/rejeição automatizada e documentação de recuperação;
- nenhuma reutilização por similaridade de kernel ou modelo.

## Não planejado sem nova autorização e evidência

- bypass de FRP/MDM/operadora;
- root oculto ou execução automática no boot;
- suporte universal por tentativa sequencial de exploits;
- modificação silenciosa de boot/vbmeta;
- upload de relatórios ou payloads.
