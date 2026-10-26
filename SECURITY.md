# Segurança

## Escopo

A versão 0.3.11 contém um executor de root experimental para um alvo exato, diário persistente de falhas e disparo nativo controlado por checkpoint. Problemas prioritários incluem:

- correspondência incorreta entre aparelhos, kernels ou firmwares;
- bypass do preflight nativo, consentimento ou guard de foreground;
- sucesso de root reportado sem evidência de daemon/módulo;
- truncamento de comandos, timeout falso ou repetição perigosa no mesmo boot;
- autoboot, execução oculta ou download de payloads;
- binários alterados sem código correspondente, hash e licença;
- coleta/vazamento de identificadores ou dados pessoais;
- importação de JSON fora da allowlist;
- boot images malformadas que excedam limites ou escapem do worker;
- comandos ADB que invoquem serviços, alterem propriedades ou tentem escalada.

## Relato

Não publique relatórios de aparelho contendo dados pessoais, segredos, offsets sensíveis inéditos ou artefatos de terceiros sem autorização. Ao relatar um problema, descreva a versão do app, a rota de código afetada, o resultado esperado e um caso de teste sanitizado. Logs de kernel devem ser revisados antes de compartilhar.

## Uso

Somente em dispositivos próprios ou com autorização explícita. Não utilize este projeto para contornar MDM, FRP, bloqueio de operadora, propriedade ou controles de acesso de terceiros.

O executor pode causar panic, reboot, perda de dados e alterações temporárias de segurança. Mantenha backup e recuperação disponíveis. Não execute em firmware diferente do alvo publicado.
