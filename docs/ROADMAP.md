# Roadmap

## Fase 01 — Diagnóstico e matriz de compatibilidade ✅

- [x] Projeto web/Android compartilhado;
- [x] Identificação do alvo SM-G990E/r9s;
- [x] Leitura nativa e coletor ADB somente leitura;
- [x] Importação manual e relatório local;
- [x] Catálogo DFRoot, GhostLock e Magisk com fontes;
- [x] Regras fail-closed e testes;
- [ ] Validação do diagnóstico em um SM-G990E físico.

**Critério de saída:** relatório real revisado, sem campos sensíveis e com dados de kernel/firmware suficientes para iniciar um registro de alvo.

## Fase 02 — Boot Lab e perfil de firmware r9s 🚧

- [x] Interface Glass azul/ciano;
- [x] Sandbox estática local para boot.img v0–v4;
- [x] SHA-256, mapa de segmentos, cmdline e achados de hardening;
- [x] Perfil de referência SM-G990E/r9s;
- [x] Inventário ADB autorizado de serviços, sem escalada ou invocação;
- [x] Testes de parser, entrada truncada, redação e política de coleta;
- [ ] Validar um boot.img oficial e comparar o relatório com uma ferramenta independente;
- [ ] Criar um documento por firmware testado;
- [ ] Confirmar `/proc/version`, `uname -r`, fingerprint e patch no hardware;
- [ ] Obter fontes/binários de kernel por canais legítimos quando necessários;
- [ ] Registrar configuração, backports e mitigações Samsung relevantes;
- [ ] Especificar limites de um backend dinâmico antes de chamá-lo de VM;
- [ ] Definir recuperação antes de qualquer teste dinâmico.

**Critério de saída:** evidência reproduzível de que um alvo específico merece desenvolvimento; os demais permanecem fora do escopo.

## Fase 03 — Adaptador experimental isolado

- [ ] Escolher uma única rota com evidência, sem “usar todos os exploits” indiscriminadamente;
- [ ] Implementar fora do app principal;
- [ ] Revisar licença e autoria de qualquer código reutilizado;
- [ ] Fixar toolchain e dependências;
- [ ] Verificar integridade de artefatos;
- [ ] Criar testes negativos para firmware/modelo incorretos;
- [ ] Manter o adaptador desconectado da UI até revisão.

**Critério de saída:** build reproduzível, análise revisada e plano de teste/recuperação aprovado.

## Fase 04 — Validação controlada no hardware

- [ ] Aparelho próprio/autorizado e backup verificado;
- [ ] Execução manual, com consentimento informado;
- [ ] Logs estruturados e limites de tentativa;
- [ ] Sem início automático no boot;
- [ ] Interromper após panic, comportamento inesperado ou divergência de pré-flight;
- [ ] Documentar resultado, inclusive falhas.

**Critério de saída:** evidência em hardware para um único perfil. Um sucesso não será generalizado para outros firmwares.

## Fase 05 — Integração mínima no app

Somente se as fases anteriores produzirem evidência suficiente:

- [ ] Adaptador assinado/verificado e catálogo versionado;
- [ ] Tela de riscos e confirmação explícita;
- [ ] Repetição do preflight imediatamente antes da ação;
- [ ] Botão de interrupção quando tecnicamente possível;
- [ ] Orientação de remoção/recuperação;
- [ ] Nenhum fallback para alvos aproximados;
- [ ] Testes instrumentados e revisão de segurança.

## Fora do roadmap automático

- suporte “universal” por nome de aparelho;
- execução sequencial de vários exploits até um funcionar;
- varredura que trate toda versão antiga como vulnerável;
- escalada automática por serviços ocultos ou ADB;
- instalação automática de módulos de origem não revisada;
- bypass de MDM, FRP, operadora ou controles de propriedade;
- ocultação de atividade, persistência furtiva ou acesso remoto;
- promessa de preservar Knox/Play Integrity sem evidência específica.
