# Segurança

## Escopo

Este repositório está na fase de diagnóstico. Ele não implementa root nem um exploit. Problemas prioritários nesta fase incluem:

- correspondência incorreta entre aparelhos ou firmwares;
- bypass das regras fail-closed;
- coleta/vazamento de identificadores ou dados pessoais;
- execução de comandos não declarados;
- importação de JSON que altere campos fora da allowlist;
- interpretação insegura do estado do bootloader;
- dependências ou scripts que façam upload sem ação explícita;
- boot images malformadas que ultrapassem limites ou escapem o worker;
- cmdlines/relatórios que exponham identificadores;
- comandos ADB que invoquem serviços, alterem propriedades ou tentem escalada.

## Relato

Não publique relatórios de aparelho contendo dados pessoais, offsets sensíveis inéditos ou artefatos de terceiros sem autorização. Ao relatar um problema, descreva a versão do app, a rota de código afetada, o resultado esperado e um caso de teste sanitizado.

## Uso

Somente em dispositivos próprios ou com autorização explícita. Não utilize este projeto para contornar MDM, FRP, bloqueio de operadora, propriedade ou controles de acesso de terceiros.
