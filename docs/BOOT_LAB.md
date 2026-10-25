# Boot Lab

## Escopo da versão 0.3.0

O Boot Lab é uma **sandbox estática local**, não uma máquina virtual do Galaxy S21 FE. Ele não inicializa o kernel, não emula Exynos 2100, TrustZone, RKP, DEFEX ou periféricos Samsung e não executa código do arquivo importado.

### Análise de boot.img

- Entrada por seleção ou arrastar/soltar;
- limite de 128 MiB;
- processamento em Web Worker para não bloquear a interface;
- SHA-256 via Web Crypto;
- validação da assinatura `ANDROID!`;
- Android boot image headers v0, v1, v2, v3 e v4;
- verificação de limites de kernel, ramdisk, second, DTB e assinatura, conforme o formato;
- página, versão/patch declarados, cmdline e formato de compressão reconhecível por assinatura;
- busca de `Linux version …` quando o texto está visível no segmento do kernel;
- cmdline com remoção de tokens que pareçam IMEI, serial, UUID ou identificadores;
- comparação conservadora com o perfil de referência SM-G990E/r9s;
- exportação de metadados, nunca do boot.img original.

Arquivos `boot.img.lz4`, `AP*.tar`, ZIP e outros containers não são tratados como boot image bruta. Extraia o `boot.img` com uma ferramenta confiável antes da importação. O parser rejeita entrada truncada ou com segmentos fora do arquivo.

### O que os resultados significam

- **Estrutura válida:** os campos reconhecidos estão dentro dos limites do arquivo; não é validação de autenticidade.
- **Indícios consistentes:** alguns metadados convergem com a referência; não é identificação nem certificação do aparelho.
- **Conflito:** algum metadado diverge da referência; revise a origem antes de continuar.
- **Flag insegura:** uma string específica foi encontrada na cmdline; o estado real do sistema precisa ser confirmado separadamente.
- **Nenhum CVE confirmado:** versão de kernel não comprova vulnerabilidade porque correções podem ter sido aplicadas por backport.

## Superfície ADB

O modo Superfície ADB importa o relatório criado por:

```bash
python3 scripts/collect_usb_surface.py --output usb-surface.json
```

O coletor exige um único aparelho com depuração USB autorizada. Ele reúne:

- diagnóstico básico de build/kernel;
- saída de `id` e `getenforce`;
- `ro.debuggable` e `ro.secure`;
- serviços registrados pelo `service list` e interfaces declaradas.

A UI permite pesquisar nome/interface e mostra no máximo 200 resultados por vez para manter a navegação responsiva.

### Limites deliberados

O coletor **não** executa `adb root`, `su`, `setprop`, `pm grant`, `appops`, `dumpsys` em serviços, chamadas Binder ou alterações de permissões. Um serviço listado não é necessariamente oculto, acessível ou vulnerável. O objetivo é inventário e revisão, não escalada automática.

## Por que ainda não há emulação dinâmica

Inicializar um kernel ARM64 em QEMU não reproduz automaticamente um S21 FE. O comportamento de boot Samsung depende de bootloader, DTB, vendor_boot, TrustZone, hypervisor, RKP, DEFEX, drivers e periféricos. Apresentar uma VM genérica como equivalente criaria evidência falsa.

Uma futura etapa dinâmica precisa de um backend separado com:

1. definição explícita do que é emulado e do que permanece fora do modelo;
2. snapshots imutáveis e limites de CPU/RAM/tempo;
3. nenhum acesso à rede ou ao aparelho físico por padrão;
4. logs estruturados e descarte do ambiente ao final;
5. nenhuma execução automática de exploits;
6. validação independente dos resultados antes de relacioná-los ao hardware real.

## Privacidade e robustez

- O arquivo não é enviado a servidores nem persistido pelo app.
- Relatórios têm schema próprio e tamanho limitado na importação.
- Dados desconhecidos em relatórios ADB são descartados.
- `diagnostic*.json`, `usb-surface*.json` e `boot-analysis*.json` são ignorados pelo Git.
- Parser, redação de cmdline, formatos v0–v4, arquivos truncados e política ADB possuem testes automatizados.
