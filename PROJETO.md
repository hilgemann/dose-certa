# DoseCerta — Documento Norteador do Projeto (v1, PWA)

> Este documento é a fonte de verdade do projeto. Qualquer sessão de vibe coding (Claude Code ou similar) deve ler este arquivo inteiro antes de gerar código. Se algo no código conflitar com este documento, este documento vence: atualize um dos dois, nunca deixe divergir.

---

## 1. O problema que este app resolve

O inseminador está no curral, sem internet, e o produtor pergunta algo sobre o estoque de sêmen dele (quantas doses, de qual touro, onde está). Hoje a resposta exige anotar a pergunta, ir até a cooperativa ou um computador, conferir e responder depois.

**O app existe para responder essa pergunta na hora, pelo iPhone, mesmo sem internet.**

Se uma funcionalidade não ajuda a responder isso mais rápido, ou a manter o estoque correto, ela não entra na v1.

---

## 2. Contexto de uso (restrições fixas)

- **Um único usuário, um único iPhone.** Sem login, sem servidor, sem nuvem.
- **Todos os dados ficam no próprio aparelho** (IndexedDB).
- **Precisa funcionar em modo avião**, no meio do curral.
- **Uso com mão suja, molhada ou de luva, sob sol forte.** Botões grandes, contraste alto.
- **O usuário não é técnico.** Nada de telas de configuração, nada de termos de TI.

---

## 3. Escopo da v1

### Dentro
- PWA instalável na tela inicial do iPhone, 100% offline após a primeira visita.
- As telas da seção 6.
- Cadastro mínimo dentro do app: produtor e touro novos direto em "Lançar entrada", e uma tela simples para botijões. Sem isso o app instalado abriria vazio e sem como começar.
- Correção de erros: corrigir ou apagar lançamentos e editar cadastros (regras 6 e 7 da seção 5).
- Backup e restauração (seção 7). **É obrigatório, não opcional.**
- Aviso na tela inicial quando o último backup tiver mais de 7 dias.

### Fora (não construir agora; registrar na seção 13)
- Nuvem, sincronização, login, vários usuários ou vários aparelhos.
- Leitor de código de barras/QR.
- Relatórios avançados, gráficos, PDF.
- Notificações push.
- Multi-fazenda e transformar em produto para outros inseminadores.

Se surgir vontade de implementar algo da lista "Fora", **pare e anote na seção 13**.

---

## 4. Stack técnica (decisões tomadas, não rediscutir a cada sessão)

| Camada | Escolha | Observação |
|---|---|---|
| Tipo de app | **PWA** | Instalado pelo Safari: Compartilhar > Adicionar à Tela de Início |
| Linguagem | HTML + CSS + **JavaScript (ES modules)**, sem etapa de build | Simples de gerar, ler e depurar |
| Banco de dados | **IndexedDB** | Via um wrapper pequeno escrito no próprio projeto, sem biblioteca externa |
| Offline | **Service worker** com cache versionado | Ver seção 8 |
| Backup | **Web Share API** com arquivos + fallback de download | Ver seção 7 |
| Hospedagem | **GitHub Pages** (repositório público) | Ver seção 10 |
| Testes | **Runner nativo do Node** (`node --test`) | Ver seção 9 |
| Dependências | **Nenhuma**, salvo justificativa escrita aqui | Cada dependência é mais uma coisa que pode quebrar |

Não trocar nenhuma dessas escolhas sem atualizar este documento primeiro.

---

## 5. Modelo de dados

Hierarquia física: `Botijão → Canecão → Raque (Touro + Quantidade)`. O produtor é dono do touro.

**Nome:** na tela e na planilha escreve-se sempre **"hack"** (o hack, os hacks). Neste documento, no código e no backup o campo se chama `raque`, nome com que foi publicado; não renomear, para não exigir conversão dos dados.

A raque leva o nome ou código do touro. Um touro pode ter várias raques no mesmo canecão, então elas são numeradas **por touro e canecão** (Raque 1, Raque 2...). Cada raque com doses é uma alocação. Um número volta a ser usado quando a raque esvazia. A partida, impressa na palheta, não é registrada.

Cada item abaixo é um *object store* do IndexedDB. Todos têm `id` numérico autoincrementado.

### `botijoes`
| Campo | Tipo | Observação |
|---|---|---|
| apelido | texto | ex.: "BOT-01" |
| litragem | número | ex.: 20, 32 |
| capacidade_doses | número | ex.: 1200, 3000 |
| tipo | texto | `"estoque"` ou `"campo"` |
| dono | texto | `"proprio"` ou `"cliente"` |

### `canecoes`
| Campo | Tipo | Observação |
|---|---|---|
| botijao_id | número | referência a `botijoes` |
| numero | número | posição no botijão (1 a 6) |
| cor | texto | cor usada na tela, igual ao canecão físico |

### `produtores`
| Campo | Tipo | Observação |
|---|---|---|
| nome | texto | |
| contato | texto | telefone, opcional |

### `touros`
| Campo | Tipo | Observação |
|---|---|---|
| produtor_id | número | referência a `produtores` |
| nome_codigo | texto | ex.: "Ophir" |

### `alocacoes` (saldo atual: "o que está lá agora")
| Campo | Tipo | Observação |
|---|---|---|
| canecao_id | número | |
| touro_id | número | |
| raque | número | 1, 2, 3... por touro e canecão |
| quantidade | número | nunca negativa |

### `transacoes` (histórico: "o que aconteceu")
| Campo | Tipo | Observação |
|---|---|---|
| tipo | texto | `"entrada"`, `"saida"` (uso) ou `"perda"` (palheta quebrada ou perdida) |
| data | texto | ISO `AAAA-MM-DD` |
| touro_id | número | |
| canecao_id | número | obrigatório em entrada; em saída e perda, de onde saiu |
| raque | número | idem |
| quantidade | número | sempre positiva; o sinal vem do `tipo` |
| vacas | número, opcional | nº de vacas inseminadas, se ele quiser anotar |

### Regras de negócio (inegociáveis)
1. **Saldo e histórico nunca podem divergir.** Toda `saida` ou `perda` reduz a `alocacao` e grava a `transacao` **na mesma transação do IndexedDB**. Se um dos dois falhar, nenhum é gravado.
2. **Toda `entrada`** cria a `alocacao` (se não existir para aquele canecão + touro + raque) ou soma nela.
3. **Saída ou perda maior que o saldo é rejeitada**, com mensagem clara. O saldo nunca fica negativo.
4. **Total de um produtor** = soma de todas as alocações dos touros dele.
5. **Espaço livre de um canecão** = (capacidade do botijão ÷ 6) − doses alocadas nele. É uma estimativa, e a tela deve dizer isso.
6. **Corrigir ou apagar um lançamento** desfaz o efeito antigo no saldo e aplica o novo, na mesma transação do IndexedDB. É recusado se algum saldo ficar negativo. O tipo (entrada, saída ou perda) não muda: nesse caso, apagar e lançar de novo.
7. **Apagar um cadastro** (produtor, touro ou botijão) só é permitido se não houver nenhum lançamento ligado a ele.
8. **Perda** tira doses do saldo como uma saída, mas aparece separada no histórico e não tem vacas.
9. **Cada raque leva até 20 doses.** Uma entrada é lançada pelo total; o app **sugere** a divisão em raques de 20, mais uma com o resto (125 doses = 6 de 20 e 1 de 5), e o usuário aceita ou edita. Só grava se a soma bater com o total. Raques gravadas acima do limite, antes desta regra, continuam valendo, mas não recebem mais doses. Corrigir ou apagar um uso pode devolver doses acima do limite: elas já estavam lá.

### Versões do formato
- **1:** sem raque e sem perda.
- **2:** com raque e perda. O banco e os backups da versão 1 são convertidos sozinhos, com tudo na raque 1.

---

## 6. As telas da v1

Protótipo visual de referência: `prototipo_app_semen.html` (se estiver na pasta do projeto). Seguir o fluxo e o visual dele.

1. **Buscar produtor.** Campo de busca por nome. Lista com nome, cor do canecão, total de doses e nº de touros. Tocar abre a ficha.
2. **Ficha do produtor.** Nome, contato, total. Lista de touros com localização (botijão/canecão/raque) e saldo. Botões "Lançar uso" e "Lançar entrada".
3. **Lançar uso (saída).** Produtor e touro pré-selecionados. Stepper grande de quantidade. Data (padrão: hoje). Preview do saldo depois do lançamento. Confirmar grava e volta para a ficha. A mesma tela lança perda, trocando a opção no topo.
4. **Mapa dos botijões.** Seletor de botijão e grade de canecões coloridos com ocupação. Tocar mostra o conteúdo ou o espaço livre estimado.
5. **Lançar entrada (compra).** Mesma lógica da tela 3, pedindo também em qual canecão e raque guardar. Pede o total de doses e sugere a divisão em raques de até 20, que pode ser aceita ou editada. Abre pela ficha (produtor pré-selecionado) ou pela tela inicial. Permite criar produtor e touro novos ali mesmo; o cadastro novo e a entrada são gravados **na mesma transação**.
6. **Histórico por data** (versão simples). Escolher um dia e ver os lançamentos (usos, perdas e entradas): touro, produtor, doses e vacas. Tocar num lançamento abre a correção (tela 9). Entra depois das telas 1 a 5.
7. **Backup** (seção 7), acessível por um ícone fixo.
8. **Cadastrar botijão.** Apelido, litragem, capacidade em doses, tipo e dono. Cria junto os 6 canecões, com a cor de cada um. Acessível pelo mapa. A mesma tela edita um botijão existente.
9. **Corrigir lançamento.** Muda touro, canecão, quantidade, data e vacas, ou apaga, com confirmação. Aberta pelo histórico ou pela lista de lançamentos da ficha.
10. **Editar produtor e touro.** Nome e telefone do produtor, nome do touro, e apagar quando a regra 7 permitir. Aberta pela ficha.

### Regras de UX
- Da busca até ver o saldo do produtor: **no máximo 2 toques.**
- Alvos de toque com **no mínimo 48 px**. Stepper e botões principais bem maiores.
- Campos de texto com **fonte de 16 px ou mais**, para o iOS não dar zoom ao focar.
- Respeitar a área segura do iPhone (`env(safe-area-inset-*)`).
- **Aparência de app de iPhone:** fonte do sistema (nunca fonte baixada), título grande que encolhe na barra do topo, listas agrupadas com seta, controle segmentado para duas opções, abas embaixo. Telas abertas pelas abas não têm botão de voltar. Um só botão verde cheio por tela. Lista vazia nunca fica em branco: mostra o que fazer, com botão.
- Cores e medidas ficam nas variáveis do início de `css/app.css`. Animações curtas (até 300 ms), desligadas se o iPhone estiver com "Reduzir Movimento".
- Fundo claro com blocos brancos e topo verde-escuro, contraste alto para o sol, números grandes. (Até a versão 4 o fundo era escuro; mudou porque o app não passava aparência profissional.) Cor do canecão igual à do canecão físico.
- Nenhuma tela pode depender de rede, nem mostrar erro por falta dela.

---

## 7. Backup e restauração (obrigatório na v1)

Os dados só existem neste iPhone. Perder o aparelho ou limpar o app significa perder o estoque. Por isso:

### Exportar backup completo (JSON)
- Arquivo com `schema_version`, data/hora e **todos** os stores.
- Nome: `dose-certa-backup-AAAA-MM-DD.json`.
- Entregue pela **Web Share API com arquivo** (`navigator.share({ files })`, após checar `navigator.canShare`). Isso abre a folha de compartilhamento do iPhone: WhatsApp, Salvar em Arquivos (iCloud), AirDrop, e-mail.
- **Fallback:** se o compartilhamento não for suportado, baixar o arquivo (link `download` com Blob).
- Deve ser disparado por um toque do usuário (exigência do iOS).

### Exportar planilha de estoque (CSV)
- Uma linha por alocação: produtor, touro, botijão, canecão, hack, saldo.
- UTF-8 com BOM e separador `;`, para abrir certo no Numbers e no Excel em português.
- Serve para ler, imprimir e mandar a um produtor. **Não** serve para restaurar.

### Importar backup (JSON)
- Seletor de arquivo (`<input type="file">`), que alcança Arquivos e WhatsApp.
- **Validar** `schema_version` e a estrutura antes de tocar nos dados.
- **Pedir confirmação**, deixando claro que substitui tudo o que existe hoje.
- Importar tudo numa única transação: se algo falhar, os dados atuais permanecem intactos.

### Lembrete
- Guardar a data do último backup. Se passar de 7 dias, mostrar aviso discreto na tela inicial.
- Oferecer o backup logo após registrar uma entrada (compra), que é o evento mais custoso de perder.

### Orientação ao usuário (texto dentro do app)
Mandar para o WhatsApp não é guardar. O destino recomendado é **Salvar em Arquivos (iCloud)**.

---

## 8. Offline e instalação no iPhone

- **Service worker** (`sw.js` na raiz do projeto) que faz pré-cache de todos os arquivos do app na primeira visita.
- **Cache versionado** (`CACHE_VERSION`). Ao mudar qualquer arquivo, a versão sobe e o cache antigo é apagado na ativação.
- `manifest.webmanifest` com nome "DoseCerta", ícones (180×180 e 512×512), `display: standalone`, cores.
- Meta tags para iOS (`apple-mobile-web-app-capable`, `apple-touch-icon`, `viewport-fit=cover`).
- Chamar `navigator.storage.persist()` ao iniciar, para pedir armazenamento persistente.
- **Usar sempre pelo ícone da tela inicial, nunca pela aba do Safari.** Os dados de sites no Safari podem ser apagados pelo iOS após um tempo sem uso. Mostrar essa orientação na primeira abertura.
- Quando houver versão nova, avisar ("Atualização disponível, tocar para aplicar") em vez de trocar o app no meio de um lançamento.

### Caminhos relativos (obrigatório, por causa do GitHub Pages)
O app é servido de uma subpasta (`https://usuario.github.io/dose-certa/`), não da raiz do domínio. Portanto:
- **Nunca** usar caminho começando com `/` (como `/sw.js` ou `/css/app.css`). Sempre `./sw.js`, `./css/app.css`.
- No `manifest.webmanifest`: `"start_url": "./"` e `"scope": "./"`.
- Ao registrar o service worker: `navigator.serviceWorker.register('./sw.js')`.
- A lista de arquivos do pré-cache usa caminhos relativos (`./index.html`, `./js/app.js`, ...).
- Ícones referenciados de forma relativa.

### Critério de aceite offline (teste obrigatório no iPhone real, com o app publicado)
1. Instalar pelo Safari, com internet.
2. Abrir pelo ícone e cadastrar dados de exemplo.
3. Ativar o **modo avião** e fechar o app por completo.
4. Abrir de novo e conferir que os dados continuam lá.
5. Lançar uma saída de teste e conferir o saldo.
6. Exportar o backup JSON e importar de volta.

Se qualquer passo falhar, a v1 não está pronta.

---

## 9. Testes e TDD (inegociável para a regra de negócio)

**TDD é obrigatório em tudo que for lógica de estoque.** A ordem é sempre:

1. Escrever o teste que falha (**vermelho**).
2. Rodar e ver falhar pelo motivo certo.
3. Escrever o mínimo de código para passar (**verde**).
4. Refatorar, com os testes ainda verdes.

Nenhum código de regra de negócio entra sem teste escrito antes. Em sessão de vibe coding, o prompt deve pedir explicitamente: "escreva os testes primeiro, mostre-os falhando, depois implemente".

### Onde se aplica (módulo `js/core/`, funções puras, sem tocar no navegador)
- Saída reduz o saldo e gera o histórico, juntos.
- Saída acima do saldo é rejeitada e não altera nada.
- Entrada cria ou soma a alocação correta.
- Perda reduz o saldo como a saída. Numeração das raques novas.
- Conversão de dados da versão 1 para a 2.
- Total do produtor, saldo por touro, espaço livre do canecão.
- Busca de produtor (acentos e maiúsculas/minúsculas, ex.: "sitio" encontra "Sítio").
- Corrigir e apagar lançamento: saldo e histórico continuam iguais, e saldo negativo é recusado.
- Editar e apagar cadastros.
- Validação dos cadastros (campos obrigatórios, nome repetido) e montagem dos 6 canecões de um botijão novo.
- **Backup:** exportar e importar devolvem exatamente os mesmos dados (ida e volta).
- Importar arquivo inválido ou de versão desconhecida é rejeitado sem alterar nada.
- Geração do CSV (separador, aspas, acentos).

### Como organizar para ser testável
A lógica fica em `js/core/` como funções puras que recebem e devolvem dados. A camada de IndexedDB (`js/db/`) só persiste. As telas só chamam o `core/`. Assim os testes rodam no Node, sem navegador.

### O que NÃO é coberto por teste automatizado
Visual, toques e comportamento do iOS são verificados **manualmente no iPhone real**, incluindo o critério de aceite da seção 8. Não confiar em "a IA disse que funciona".

Comando: `node --test`.

---

## 10. Publicação e atualização (GitHub Pages)

- O repositório se chama `dose-certa` e é **público** (plano gratuito). Por isso, **nunca commitar dados reais** do estoque. Dados de exemplo só fictícios.
- Ativar em Settings > Pages > Deploy from a branch > `main` > pasta raiz.
- O link final é `https://<usuario>.github.io/dose-certa/`.
- **Fluxo de atualização:** mudar o código, rodar `node --test`, **subir a `CACHE_VERSION`** em `sw.js`, `git push`, esperar 1 a 2 minutos, abrir no iPhone com internet e aplicar a atualização.
- **Instalação no iPhone:** abrir o link no Safari, Compartilhar > Adicionar à Tela de Início, e abrir sempre pelo ícone.
- **Desenvolvimento local:** servir a pasta com `npx serve` e abrir no navegador do computador. O teste de service worker e o critério de aceite offline só valem **no iPhone, no link publicado** (o service worker exige HTTPS).
- **Se a hospedagem sair do ar:** o app já instalado continua funcionando e os dados ficam no aparelho. Para reinstalar em outro iPhone, publicar a mesma pasta em qualquer lugar e importar o backup JSON.

---

## 11. Estrutura de pastas e convenções de nomes

```
dose-certa/
├── index.html
├── manifest.webmanifest
├── sw.js                    # service worker
├── icons/
├── css/
│   └── app.css
├── js/
│   ├── app.js               # inicialização e roteamento entre telas
│   ├── screens/             # uma tela por arquivo
│   ├── core/                # regras de negócio (funções puras) <- com TDD
│   ├── db/                  # IndexedDB: abrir, ler, gravar em transação
│   └── backup/              # exportar/importar JSON, CSV, compartilhar
├── tests/                   # testes do core/ e do backup/
└── PROJETO.md               # este arquivo
```

| O quê | Padrão | Exemplo |
|---|---|---|
| Pasta do projeto e repositório | kebab-case, minúsculas, sem acento | `dose-certa` |
| Pastas internas | minúsculas, uma palavra | `core`, `db`, `screens`, `backup` |
| Arquivos | kebab-case | `ficha-produtor.js`, `exportar-backup.js` |
| Variáveis e funções no código | camelCase | `saldoAtual`, `registrarSaida()` |
| Campos do banco e do JSON de backup | snake_case | `produtor_id`, `nome_codigo` |
| Nome visível ao usuário | "DoseCerta" | título, manifesto, ícone |

Código e nomes técnicos em português, de forma consistente com o domínio (`produtor`, `canecao`, `alocacao`).

---

## 12. Convenções para as sessões de vibe coding

- **Uma tela ou uma funcionalidade por sessão.** Nunca "faz o app inteiro".
- **TDD na regra de negócio** (seção 9): testes primeiro, mostrados falhando.
- **Commit a cada etapa funcional**, com os testes verdes.
- **Testar no iPhone real a cada mudança relevante**, sobretudo service worker, backup e instalação.
- **Seguir o modelo de dados da seção 5 exatamente.** Se a IA sugerir mudar, atualizar este documento primeiro.
- **Subir `CACHE_VERSION`** a cada publicação que mude arquivos do app.
- **Caminhos sempre relativos** (seção 8).
- **Sem dependência nova** sem justificativa escrita aqui.
- **Dados de exemplo (seed)** só em modo de desenvolvimento, nunca sobrescrevendo dados reais, e sempre fictícios.

### Ordem sugerida das sessões
1. Estrutura do projeto, `js/core/` com testes (TDD) e camada de IndexedDB.
2. Tela 1 (busca) e tela 2 (ficha), com dados de exemplo.
3. Tela 3 (lançar uso), tela 5 (lançar entrada, com cadastro de produtor e touro) e tela 8 (cadastrar botijão).
4. Tela 4 (mapa).
5. Backup: exportar JSON/CSV, importar, aviso de 7 dias.
6. Service worker, manifest, ícones, publicação no GitHub Pages e **teste em modo avião no iPhone**.
7. Tela 6 (histórico por data) e ajustes com os dados reais.

---

## 13. Ideias para depois (não implementar agora)

- Nuvem e sincronização, para uso em mais de um aparelho.
- Leitor de código de barras/QR nas palhetas.
- Registrar a partida (lote) impressa na palheta.
- Transferir doses entre canecões ou raques num lançamento próprio.
- Relatórios avançados e PDF.
- Cadastro mais completo de botijões (nível de nitrogênio, alertas de reabastecimento).
- Virar produto para outros inseminadores.

*(Anotar novas ideias aqui em vez de implementar na v1.)*

---
