# Segurança

## Escopo

A versão `0.3.15-hzh4.11` contém o mesmo executor experimental da `hzh4.7` (cadeia inalterada), um gravador de evidências do kernel corrigido e a leitura do motivo do último reboot — exclusivo para SM-G990E/r9s/HZH4, Android 16/API 36. O estado atual é uma revisão de investigação: a `hzh4.7`, a `hzh4.8` e a `hzh4.9` reiniciaram no aparelho e **não devem ser repetidas** como tentativa de sucesso. Os acréscimos de comportamento são: um `PARTIAL_WAKE_LOCK` mantido apenas durante uma tentativa explícita em primeiro plano (nunca no boot), a leitura de bateria pelo broadcast fixo `ACTION_BATTERY_CHANGED` com aviso (não bloqueio) abaixo de 50% e sem carregador, e o gravador de evidências que passou a fazer `fsync` somente do próprio arquivo em vez de `sync` global. Problemas prioritários incluem:

- correspondência incorreta de aparelho, firmware, patch ou kernel;
- bypass de preflight, consentimento, foreground ou tentativa única;
- root reportado sem round trip e `id -u` exatamente `0`;
- KernelSU reportado sem RC novo, `debug info` 32601/UAPI 2/LKM e segunda identidade;
- confusão entre root-only e sucesso completo;
- restauração nativa concorrendo com `StringPrintf`, tráfego de propriedades, worker/transição sem prova externa ou `insmod`/mounts;
- gate liberado sem UID 0 pelo FIFO, evidências `dfWB`/SELinux/swappiness ignoradas ou KernelSU antes da nova identidade pós-cleanup;
- truncamento de comandos, timeout falso ou reutilização de resultados antigos;
- autoboot, execução oculta ou payloads sem origem, hash e licença;
- coleta de identificadores/dados pessoais ou importação fora da allowlist;
- comandos ADB que alterem estado fora do procedimento explicitamente autorizado.

## Relato

Não publique relatórios com dados pessoais, segredos ou artefatos de terceiros sem autorização. Informe a versão do app, a fase persistida, o resultado esperado e um caso sanitizado. Preserve resultados negativos e logs de reboot; revise-os antes de compartilhar.

## Uso

Somente em dispositivos próprios ou com autorização explícita. Não utilize para contornar MDM, FRP, bloqueio de operadora, propriedade ou controles de terceiros.

A cadeia pode causar panic, reboot, perda de dados, SELinux permissivo e alterações temporárias de mounts. Mantenha backup e recuperação disponíveis. Root-only não é KernelSU ativo; compilação e hashes não são validação física.
