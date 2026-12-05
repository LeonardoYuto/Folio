# Folio — Contexto Completo do Projeto para o Time de Agentes

> **Propósito deste documento:** servir como fonte única de contexto funcional, visual, arquitetural e operacional para qualquer agente que trabalhe no desenvolvimento do aplicativo **Folio**. Leia este arquivo antes de propor mudanças ou criar código.

---

## 1. Visão Geral do Projeto

| Campo | Definição |
|---|---|
| **Nome do aplicativo** | **Folio** (*"Notion para livros"* em PDF) |
| **Plataforma alvo (v1)** | **Android** (uso pessoal via APK, 100% offline / local-first após instalado) |
| **Workspace ativo no PC** | `c:\Users\Leo\Downloads\Folio` |
| **Ambiente Windows verificado** | `Node v24.5.0`, `npm 11.5.1`, `Git 2.53.0.windows.1`, sem `ANDROID_HOME` configurado |
| **Stack técnica fechada** | **React Native + Expo (TypeScript + Expo Router)** + **`expo-sqlite`** + renderizador nativo de PDF + **EAS Build** na nuvem gratuita do Expo (Development Build + OTA/rede local) |
| **Mockup completo no Figma** | `https://www.figma.com/design/6Tsuj67aXWNVZNjQOm4L3F` (`fileKey`: `6Tsuj67aXWNVZNjQOm4L3F`) |
| **Spec original de brainstorming** | `C:\Users\Leo\.gemini\antigravity\scratch\pdf-study-app\docs\superpowers\specs\2026-12-04-pdf-study-app-design.md` |

---

## 2. Problema, Proposta de Valor e Identidade (Branding)

### A Dor Original
O usuário encontra e acumula muitos livros técnicos e de estudo em PDF no computador. Porém, ler PDFs longos dando scroll no monitor pelo navegador é cansativo, frio e quebra o ritmo — fazendo o usuário abandonar e esquecer os livros.

### A Proposta do Folio
Transformar o celular Android em um **refúgio pessoal de leitura e estudo** offline e sem distrações:
- Em vez de tratar o PDF como um arquivo solto, o Folio dá a cada livro o seu próprio **Workspace**, reunindo no mesmo lugar a leitura limpa em tela cheia e as anotações organizadas em múltiplos **Cadernos**.
- Ao tocar na tela durante a leitura, o usuário acessa rapidamente o caderno do livro preservando a página exata onde está e pode inserir múltiplos atalhos clicáveis (`Pág. X`) no meio dos resumos.
- A memória automática da última página e o destaque visual de progresso na tela inicial (**"Continuar lendo"**) combatem diretamente o abandono dos livros.

### Personalidade da Marca e Diretrizes de Texto (Copywriting)
- **Personalidade:** equilíbrio entre a calma tátil de um livro físico acompanhado de um caderno bem cuidado e a leveza modular de uma ferramenta digital de produtividade. Tom intimista, inteligente e minimalista — nunca rígido, corporativo ou excessivamente acadêmico.
- **Idioma da interface:** 100% em **português (pt-BR)**.
- **Estilo de UI copy:**
  - Usar sempre **sentence case** (evitar títulos ou etiquetas em ALL CAPS).
  - Usar **voz ativa e objetiva** nos botões (ex.: `"Importar PDF"`, `"Continuar leitura na página 142"`, `"Criar nota vinculada à Pág. 142"`, `"Excluir livro"`).
  - Não usar setas decorativas (`→`) dentro de botões nem cadeias genéricas de metadados com pontos centrais (`A · B · C`) quando uma frase natural for mais clara.
  - Nunca expor jargões técnicos internos ao usuário (falar em `"Salvo no aparelho"`, não em `"DocumentDirectory"` ou `"SQLite"`).

---

## 3. Escopo da v1 (Objetivos, Não-Objetivos e Anti-Objetivos)

### Objetivos (dentro da v1)
- Importar livros em PDF armazenados no celular Android e organizá-los em workspaces individuais (1 workspace por livro).
- Oferecer leitura de PDF confortável em tela cheia limpa, com temas **Claro**, **Sépia** e **Escuro** (contraste confortável) e escolha entre **rolagem vertical** ou **virada horizontal página a página**.
- Salvar automaticamente a última página lida, exibir progresso (`Pág. X de Y` e `%`) e destacar os livros em andamento na seção **"Continuar lendo"**.
- Permitir criar **vários cadernos** dentro de cada workspace e **várias notas** dentro de cada caderno.
- Permitir anotar rapidamente durante a leitura: ao tocar na tela do PDF, abrir barra discreta com atalho **"Caderno"** sem perder a página atual.
- Fornecer um editor Markdown enxuto (títulos `H1`–`H3`, listas com marcadores e numeradas, checklists `- [ ]` / `- [x]`, negrito, itálico, citações `>` e blocos de código) com barra de formatação acima do teclado e alternância **Editar / Visualizar**.
- Permitir inserir **múltiplos links inline para páginas do PDF** dentro da mesma nota (`[Pág. 42](pdf://page/42)`), renderizados como chips clicáveis `Pág. 42` que levam direto de volta àquela página no leitor.
- Armazenar tudo **100% localmente** no aparelho, com modelo de dados preparado para sincronização futura com o PC.

### Não-Objetivos (explicitamente fora da v1)
- Sincronização em nuvem, contas de usuário, login ou integração ativa com PC (planejado apenas para uma fase posterior).
- Suporte a iOS na v1 (a base Expo/TS não impede iOS no futuro, mas o foco exclusivo agora é Android).
- Editor completo de blocos arrastáveis estilo Notion (menu `/` complexo, toggles aninhados, tabelas avançadas, bancos relacionais, embeds).
- Destaque, desenho ou escrita à mão diretamente sobre o canvas do PDF, ou OCR de PDFs escaneados.
- Publicação na Google Play Store (distribuição pessoal via APK).

### Anti-Objetivos (falhas inaceitáveis mesmo que o app compile)
1. **Atrito na leitura:** controles fixos poluindo a tela do PDF o tempo todo ou lentidão para navegar em livros grandes.
2. **Atrito para anotar:** exigir muitos toques para sair do PDF, achar o caderno certo e começar a escrever, ou perder a página atual ao voltar da anotação.
3. **Perda silenciosa de PDFs:** depender apenas de URIs temporárias do seletor de arquivos do Android que perdem permissão após reiniciar o aparelho e fazem o livro parar de abrir.

---

## 4. Arquitetura Técnica e Invariantes Obrigatórias

### Por que esta stack foi escolhida
- **PWA (Web + PDF.js + IndexedDB)** foi descartado por ter renderização menos fluida em PDFs longos/pesados e armazenamento menos sólido que SQLite nativo.
- **Flutter + SQLite** foi descartado por exigir setup pesado de SDK no Windows e reaproveitar menos código caso um cliente web/desktop em TypeScript seja criado no futuro.
- **React Native (Expo) + `expo-sqlite` + leitor de PDF nativo + EAS Build** entrega fluidez nativa para livros grandes, banco local robusto, código TypeScript reaproveitável e compilação Android na nuvem sem precisar instalar Android Studio no Windows.

### 6 Invariantes Arquiteturais (Nenhum agente pode violar)
1. **Cópia interna obrigatória do PDF:** todo PDF selecionado pelo usuário no Android deve ser copiado para o diretório privado do app (`FileSystem.documentDirectory`, ex.: `books/<workspaceId>.pdf`), e o leitor sempre deve abrir essa cópia local — nunca depender de `content://` temporário.
2. **Caderno `"Geral"` automático:** ao importar um novo livro (criar um workspace), criar em transação automática um caderno inicial chamado `"Geral"` (`is_default = 1`), permitindo que o usuário comece a anotar imediatamente na primeira leitura (o caderno pode ser renomeado depois).
3. **Preservação do estado do leitor:** abrir o painel rápido de Caderno (`Tela 08`) ou entrar no Editor/Visualizador de Nota (`Telas 09/10`) a partir da leitura **não pode** resetar a posição de leitura; ao voltar (`← Pág. X`), o leitor deve estar exatamente na mesma página (mantendo o componente montado ou restaurando instantaneamente a página exata).
4. **Esquema SQLite sync-ready:** todas as tabelas principais (`workspaces`, `notebooks`, `notes`) usam **UUID v4** (`TEXT PRIMARY KEY`), timestamps **ISO-8601 UTC** (`created_at`, `updated_at`) e **soft delete** (`deleted_at TEXT NULL`) para permitir sincronização futura com o PC sem migração destrutiva.
5. **Protocolo único de links de página e autosave:** todo link inline no Markdown segue estritamente o formato `[Pág. N](pdf://page/<N>)`. Um único módulo utilitário compartilhado extrai e formata esses links para a lista de notas (`04`), painel rápido (`08`) e visualizador (`10`). O editor salva automaticamente com debounce e nunca descarta alterações ao fechar o app.
6. **Exclusão segura de workspace:** excluir um livro aplica soft delete lógico (`deleted_at`) no workspace, nos seus cadernos e notas no SQLite **e remove fisicamente o arquivo `.pdf` copiado** do armazenamento interno para não vazar espaço no celular.

---

## 5. Modelo de Dados (Hierarquia e Esquema SQLite Conceitual)

### Hierarquia do Produto
```text
Biblioteca (Tela Inicial)
 └── Workspace (1 por livro)
      ├── Arquivo PDF (cópia local em documentDirectory + última página + total de páginas)
      └── Cadernos (N por workspace; "Geral" criado automaticamente)
           └── Notas (N por caderno; Markdown enxuto com múltiplos links inline [Pág. N](pdf://page/N))
```

### Esquema SQLite Conceitual (4 Tabelas)

```sql
CREATE TABLE IF NOT EXISTS workspaces (
  id TEXT PRIMARY KEY NOT NULL,              -- UUID v4
  title TEXT NOT NULL,
  author TEXT NULL,
  file_uri TEXT NOT NULL,                    -- Caminho interno em FileSystem.documentDirectory
  file_size_bytes INTEGER NOT NULL DEFAULT 0,
  cover_code TEXT NOT NULL,                  -- Sigla curta para capa tipográfica (ex.: "DDIA")
  cover_color TEXT NOT NULL,                 -- Hex determinístico da encadernação
  last_page INTEGER NOT NULL DEFAULT 1,
  total_pages INTEGER NOT NULL DEFAULT 0,    -- Preenchido ao carregar o PDF na 1ª abertura
  last_notebook_id TEXT NULL,                -- Último caderno usado neste livro
  last_opened_at TEXT NULL,                  -- ISO-8601 UTC (ordena "Continuar lendo")
  created_at TEXT NOT NULL,                  -- ISO-8601 UTC
  updated_at TEXT NOT NULL,                  -- ISO-8601 UTC
  deleted_at TEXT NULL                       -- Soft delete (ISO-8601 UTC)
);

CREATE TABLE IF NOT EXISTS notebooks (
  id TEXT PRIMARY KEY NOT NULL,              -- UUID v4
  workspace_id TEXT NOT NULL,
  name TEXT NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0,     -- 1 para o caderno "Geral" inicial
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id)
);

CREATE TABLE IF NOT EXISTS notes (
  id TEXT PRIMARY KEY NOT NULL,              -- UUID v4
  notebook_id TEXT NOT NULL,
  title TEXT NOT NULL,
  content_markdown TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT NULL,
  FOREIGN KEY (notebook_id) REFERENCES notebooks(id)
);

CREATE TABLE IF NOT EXISTS reader_preferences (
  id TEXT PRIMARY KEY NOT NULL,              -- 'global' na v1
  theme TEXT NOT NULL DEFAULT 'light',       -- 'light' | 'sepia' | 'dark'
  navigation_mode TEXT NOT NULL DEFAULT 'vertical', -- 'vertical' | 'horizontal'
  updated_at TEXT NOT NULL
);
```

---

## 6. Design System e Mapa Completo do Mockup no Figma

- **Arquivo Figma:** [Folio — Mockup Completo (Android)](https://www.figma.com/design/6Tsuj67aXWNVZNjQOm4L3F) (`fileKey`: `6Tsuj67aXWNVZNjQOm4L3F`)
- **Página:** `Folio — Interfaces Mobile`
- **Board de Design System (`00 · Design System & Componentes`):** `nodeId: 4:44`
- *(Nota para agentes que lerem o Figma: como o arquivo foi criado no plano Starter, a coleção `Folio Tokens` possui modo único `"Default"`, mantendo os temas Sépia e Escuro do leitor como tokens explícitos separados.)*

### 6.1 Tokens de Cor (18 Tokens)

| Token | Hex | Uso principal |
|---|---|---|
| `bg/canvas` | `#F7F8F5` | Fundo principal das telas (papel de algodão suave) |
| `bg/surface` | `#FFFFFF` | Cards, bottom sheets, modais e leitor tema Claro |
| `bg/subtle` | `#EEF1EC` | Campos secundários, trilhas de progresso, blocos de código |
| `border/subtle` | `#DDE2DA` | Bordas estruturais de `1px` |
| `text/primary` | `#161B18` | Títulos, corpo de texto e ícones ativos (tinta mineral) |
| `text/secondary` | `#55605A` | Subtítulos, metadados de página, datas e placeholders |
| `accent/primary` | `#1F4E43` | Verde encadernação — CTAs primários, progresso ativo, foco |
| `accent/on-primary` | `#FFFFFF` | Texto e ícones sobre `accent/primary` e `status/danger` |
| `accent/tint` | `#E3EFEA` | Fundo dos chips `Pág. X` e botões secundários de destaque |
| `accent/border` | `#B8D6CA` | Borda de `1px` dos chips `Pág. X` e badges ativos |
| `status/danger` | `#B42318` | Botão destrutivo de exclusão |
| `status/danger-tint` | `#FEE4E2` | Fundo do ícone de alerta destrutivo |
| `reader/sepia-bg` | `#F3EAD8` | Fundo da página do PDF no tema Sépia |
| `reader/sepia-chrome` | `#E8DEC8` | Abas de virada e caixas internas no tema Sépia |
| `reader/sepia-ink` | `#3A2E21` | Texto e controles no tema Sépia |
| `reader/dark-bg` | `#141816` | Fundo da página do PDF no tema Escuro |
| `reader/dark-chrome` | `#1E2421` | Caixas internas e superfícies secundárias no tema Escuro |
| `reader/dark-ink` | `#E4EAE6` | Texto e controles da status bar sobre o tema Escuro |

### 6.2 Espaçamento, Raios e Sombras
- **Espaçamento (`space/*`):** `4`, `8`, `12`, `16`, `20`, `24` (padding padrão de tela: `20px`; padding interno de cards: `12px–16px`).
- **Raios (`radius/*`):** `sm = 8` (capas pequenas, inputs, teclas), `md = 12` (cards, botões principais), `lg = 16` (cards hero, modais), `pill = 999` (chips `Pág. X`, CTAs pílula, barras de progresso), `screen = 28` (viewport mobile `393 × 852`, topo de bottom sheets `22`).
- **Sombras (`EffectStyle`):**
  - `shadow/card`: `offset (0, 2)`, `radius 8`, cor `#161B18` com `5%` de opacidade.
  - `shadow/sheet`: `offset (0, -4)`, `radius 20`, cor `#161B18` com `14%` de opacidade.

### 6.3 Tipografia (10 Estilos)

| Estilo | Família | Peso | Tamanho / Line Height | Uso |
|---|---|---|---|---|
| `display/brand` | `Newsreader` | `SemiBold` | `26px / 32px` | Marca `Folio` na Biblioteca |
| `heading/lg` | `Newsreader` | `SemiBold` | `21px / 27px` | Títulos de livro, caderno, nota visualizada e página do PDF |
| `reader/serif` | `Newsreader` | `Regular` | `15px / 24px` | Texto editorial nas telas demonstrativas do leitor |
| `heading/md` | `Plus Jakarta Sans` | `Bold` | `16px / 22px` | Títulos de seção, sheets e modais |
| `heading/sm` | `Plus Jakarta Sans` | `SemiBold` | `14px / 20px` | Títulos de cards (workspaces, cadernos, notas) |
| `body/md` | `Plus Jakarta Sans` | `Regular` | `14px / 20px` | Corpo de nota visualizada, inputs e descrições |
| `body/sm` | `Plus Jakarta Sans` | `Regular` | `12px / 17px` | Metadados, previews de nota, subtítulos e dicas |
| `label/md` | `Plus Jakarta Sans` | `SemiBold` | `13px / 18px` | Botões principais e navegação superior |
| `label/sm` | `Plus Jakarta Sans` | `SemiBold` | `12px / 16px` | Chips `Pág. X`, badges `%` e rótulos de controle |
| `code/mono` | `JetBrains Mono` | `Regular` | `12px / 18px` | Editor Markdown cru, blocos de código e teclas da toolbar |

### 6.4 Os 7 Componentes Base no Figma

| Componente | `nodeId` | Responsabilidade |
|---|---|---|
| `Comp / Status Bar` | `4:125` | Barra superior Android de referência (adaptar tinta para `reader/dark-ink` no leitor escuro) |
| `Comp / Gesture Bar` | `4:143` | Indicador inferior Android (`108 × 4` centralizado) |
| `Comp / Page Chip` | `4:147` | **Elemento assinatura:** pílula em `accent/tint` + borda `accent/border` + ícone marcador + texto `Pág. X` |
| `Comp / Workspace Item` | `4:153` | Card de livro com capa tipográfica `48 × 66`, título, páginas/cadernos, barra de progresso e badge `%` |
| `Comp / Notebook Card` | `4:166` | Card de caderno com ícone, nome, contagem de notas/data e menu `⋯` |
| `Comp / Note Card` | `4:181` | Card de nota com título, preview de 2 linhas, `SLOT` para chips `Pág. X` e data |
| `Comp / Format Key` | `4:188` | Tecla compacta (`H1`, `B`, `I`, etc.) da barra Markdown do editor |

### 6.5 Mapa das 11 Telas e Features Derivadas

| Tela | `nodeId` | Features exigidas na implementação |
|---|---|---|
| **`01 · Biblioteca (Tela Inicial)`** | `5:4` | Botão `Importar PDF`, busca em tempo real por título, seção **"Continuar lendo"** (capa, autor, página atual/total, `%`, botões `Retomar leitura` e `X cadernos`) e lista **"Seus workspaces"** ordenados por uso recente. |
| **`02 · Biblioteca (Estado Vazio)`** | `5:91` | Exibida quando não há workspaces ativos; explica o armazenamento offline e o caderno `"Geral"` automático com CTA `Selecionar PDF no aparelho`. |
| **`03 · Workspace do Livro`** | `5:128` | Top bar com voltar e menu `⋯` (renomear livro / excluir workspace), card resumo do livro (`Salvo no aparelho (X MB)`, progresso e CTA `Continuar leitura na página X`), botão `+ Novo caderno` e lista de cadernos com menu `⋯` por item. |
| **`04 · Caderno (Lista de Notas)`** | `5:222` | Top bar (`← Workspace` e `+ Nova nota`), título do caderno + subtítulo do livro/total, filtro de notas em tempo real e cards com preview + chips `Pág. X` extraídos do Markdown (tocáveis para abrir direto na página). |
| **`05 · Leitor de PDF (Tela Limpa)`** | `6:170` | Leitura em tela cheia sem barras fixas; toque único na área central alterna exibição dos controles; salvamento automático de `last_page` e `total_pages`. |
| **`06 · Leitor de PDF (Controles ao Tocar)`** | `6:192` | Barra superior (voltar, título truncado, `Pág. X / Y`) e painel inferior com slider rápido de páginas, botão primário `Caderno (<último usado>)` e botão `Aparência`. |
| **`07 · Leitor de PDF (Tema Sépia + Aparência)`** | `6:257` | Renderização com tema Sépia (e abas discretas de navegação horizontal) + bottom sheet **Aparência da leitura** alternando tema (`Claro` / `Sépia` / `Escuro`) e navegação (`Rolagem vertical` / `Virar página (horizontal)`). |
| **`08 · Leitor de PDF (Escuro + Painel Caderno)`** | `6:326` | Renderização em tema Escuro + bottom sheet **Caderno do livro** sobreposto sem desmontar/perder a página do PDF, exibindo chip `Lendo Pág. X`, seletor de caderno (`Trocar ▾` / novo), botão `+ Criar nota vinculada à Pág. X` e lista **"Continuar anotando neste caderno"**. |
| **`09 · Editor de Nota (Markdown + Teclado)`** | `7:227` | Barra superior (`← Pág. X` ou `← Caderno`, status `Salvo`, switch `Editar \| Visualizar`), editor Markdown com autosave (debounce), toolbar acima do teclado com rolagem horizontal + botão fixo **`+ Pág. X`** inserindo `[Pág. N](pdf://page/N)` na posição do cursor. |
| **`10 · Nota de Estudo (Visualizar + Chips)`** | `7:348` | Renderização editorial do Markdown (títulos, listas, checklists clicáveis que persistem no Markdown, citações com barra verde-pinho, blocos de código) convertendo `pdf://page/<N>` em `PageChip`s clicáveis que levam direto à página `N` do PDF. |
| **`11 · Modais de Gestão (Criar & Excluir)`** | `7:419` | Modal de formulário com foco automático (`Novo caderno` / reutilizado para renomear caderno e livro) e modal de confirmação destrutiva (`Excluir workspace?` / reutilizado para excluir caderno e nota). |

---

## 7. Refinamentos de UX Definidos na Revisão do Mockup

Estes 5 comportamentos foram fechados após revisar as 11 telas no Figma e devem ser seguidos exatamente assim:

1. **Parser único de links `pdf://page/<N>`:** um módulo puro centralizado faz parsing, deduplicação (para resumo em cards) e formatação de `[Pág. N](pdf://page/N)` para alimentar igualmente as telas `04`, `08` e `10`.
2. **Toolbar Markdown com `+ Pág. X` fixo:** na tela `09`, as teclas de formatação (`H1`, `H2`, `H3`, `B`, `I`, lista, numerada, checklist, citação, código) rolam horizontalmente à esquerda, mantendo o botão **`+ Pág. X`** sempre fixo e visível à direita acima do teclado.
3. **Contexto inteligente do Editor (`09`/`10`):**
   - **Aberto a partir do Leitor (`08 → 09`):** botão esquerdo mostra `← Pág. X` (retorna direto para o leitor naquela página) e o atalho insere a página atual da leitura.
   - **Aberto a partir do Caderno (`04 → 09`):** botão esquerdo mostra `← Caderno` e o atalho usa a última página salva do livro (com opção simples de ajustar o número caso o usuário queira referenciar outra página).
4. **Reaproveitamento de modais e estados vazios internos:** os dois modais da tela `11` são componentes genéricos reutilizáveis (criar/renomear + confirmar exclusão). Quando um caderno (como o `"Geral"` inicial) ainda não tiver notas, exibir estado vazio simples convidando a criar a primeira nota.
5. **Fallback determinístico para PDFs sem metadados:** caso o PDF não traga título/autor embutido ou o leitor ainda não os exponha na importação, usar o nome limpo do arquivo (sem `.pdf`), gerar `cover_code` (até 4 letras) e `cover_color` determinística a partir de uma paleta sóbria de encadernação, e permitir renomear o livro pelo menu `⋯` da tela `03`.

---

## 8. Roadmap de Implementação por Passo do Fluxo (Passos 0 a 6)

O desenvolvimento deve avançar por **fatias verticais testáveis** seguindo o fluxo do usuário, nunca deixando camadas inteiras desconectadas até o fim:

### Passo 0 — Fundação, Design System e Banco Local (`Tela 00`)
- **Escopo:** inicializar projeto Expo (TypeScript + Expo Router) em `c:\Users\Leo\Downloads\Folio`, configurar `eas.json` (perfil `development` e `preview` APK), carregar `Newsreader`, `Plus Jakarta Sans` e `JetBrains Mono`, implementar tokens/componentes base (`src/theme/`, `src/components/`) e criar camada SQLite com migrações, repositórios e utilitário puro de links `pdf://page/<N>`.
- **Critério de pronto:** tipagem TypeScript limpa, migrações rodando sem erro e testes unitários passando para repositórios SQLite + parser de links.

### Passo 1 — Biblioteca e Importação Offline (`Telas 01, 02 e Modal Excluir da 11`)
- **Escopo:** seletor de arquivos Android (`expo-document-picker`) + cópia física para `FileSystem.documentDirectory` + transação criando workspace e caderno `"Geral"`, telas `01` e `02`, busca por título, card **"Continuar lendo"** e exclusão segura de workspace (soft delete + remoção do `.pdf` físico).
- **Critério de pronto:** usuário consegue importar um PDF real, fechar e reabrir o app com o livro salvo offline, filtrar por nome e excluir com limpeza física.

### Passo 2 — Workspace do Livro e Gestão de Cadernos (`Telas 03 e 11`)
- **Escopo:** tela `03` com resumo do livro, tamanho salvo em MB, barra de progresso, listagem de cadernos, menu `⋯` (renomear livro / excluir workspace / renomear ou excluir caderno) e modal **Novo caderno**.
- **Critério de pronto:** CRUD completo de cadernos funcionando com persistência local e criação/renomeação/exclusão validadas.

### Passo 3 — Leitor de PDF e Aparência (`Telas 05, 06 e 07`)
- **Escopo:** integrar biblioteca nativa de leitura de PDF no Android, gerar o **1º Development Build via EAS Build**, implementar tela limpa sem barras (`05`), toque único abrindo/fechando controles superiores e inferiores com slider de página (`06`), persistência automática de `last_page`/`total_pages`/`last_opened_at` e bottom sheet **Aparência** (`07`) com temas Claro/Sépia/Escuro e modo Vertical/Horizontal.
- **Critério de pronto:** leitura fluida em dispositivo Android real (ou emulador) nos 3 temas e 2 modos de navegação, refletindo o `%` atualizado nas telas `01` e `03`.

### Passo 4 — Caderno, Editor Markdown e Chips `Pág. X` (`Telas 04, 09 e 10`)
- **Escopo:** lista de notas do caderno (`04`) com busca e chips extraídos, editor Markdown (`09`) com autosave (debounce), toolbar rolável + botão fixo `+ Pág. X` inserindo na posição do cursor, e modo Visualizar (`10`) com checklists interativas e chips `Pág. X` clicáveis abrindo o leitor na página exata.
- **Critério de pronto:** criação/edição de notas com múltiplos links `Pág. X`, alternância Editar/Visualizar e salto preciso do chip para a página `N` do PDF.

### Passo 5 — Ponte Leitura ↔ Anotação em Tempo Real (`Tela 08` + Integração `06/09/10`)
- **Escopo:** conectar botão **`Caderno`** da barra do leitor (`06`) ao bottom sheet **Caderno do livro** (`08`) mantendo a página do PDF preservada ao fundo, com seletor `Trocar ▾` / criar caderno, botão `+ Criar nota vinculada à Pág. X`, lista rápida de notas e retorno instantâneo `← Pág. X` do editor para a leitura.
- **Critério de pronto:** alternar entre ler e anotar acontece sem recarregar nem perder a página do livro.

### Passo 6 — Validação em Dispositivo Real, Polimento Visual e APK Final
- **Escopo:** testes ponta a ponta com PDFs grandes no Android (incluindo reinício do celular para validar persistência offline da cópia local), ajuste fino de teclado sobre a barra Markdown, conferência visual tela a tela com o Figma e geração do APK estável (`preview`/`production`) via EAS Build.
- **Critério de pronto:** todos os fluxos validados sem erros no aparelho e checklist final aprovado.

---

## 9. Guia de Colaboração e Regras para o Time de Agentes

### Regras Obrigatórias do Usuário
1. **Sempre responder em português.**
2. **Sempre explicar o porquê de cada decisão.**

### Fronteiras Sugeridas por Domínio (para Trabalho Paralelo Sem Conflitos)
- **Dados & Domínio:** `src/db/*` (conexão, migrações, queries SQLite) e `src/utils/markdownLinks.ts`
- **Design System & UI Compartilhada:** `src/theme/*` (tokens e fontes) e `src/components/*` (`WorkspaceItem`, `NotebookCard`, `NoteCard`, `PageChip`, `ActionModal`, `ConfirmModal`)
- **Fluxo Biblioteca & Workspace:** `app/index.tsx`, `app/workspace/[id].tsx`, `src/features/library/*`
- **Fluxo Leitor de PDF:** `app/reader/[workspaceId].tsx`, `src/features/reader/*`
- **Fluxo Caderno & Notas:** `app/notebook/[id].tsx`, `app/note/[id].tsx`, `src/features/notes/*`
- **Testes & Build:** `__tests__/*`, `eas.json`, `app.json`

### Checklist Mínimo Antes de Concluir Qualquer Passo
- [ ] A implementação respeita todas as **6 invariantes da Seção 4**?
- [ ] Todos os textos visíveis estão em português, em sentence case e sem jargões técnicos?
- [ ] A tela construída corresponde visualmente ao respectivo `nodeId` no Figma (`tokens`, `tipografia`, `espaçamentos`)?
- [ ] `tsc --noEmit` e os testes unitários aplicáveis foram executados após a última edição e passaram sem falhas?
