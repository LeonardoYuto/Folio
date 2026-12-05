# Progresso do Folio

> Documento de acompanhamento do desenvolvimento. Para contexto de produto, design e invariantes arquiteturais, veja [`PROJECT_CONTEXT.md`](./PROJECT_CONTEXT.md).

**Última atualização:** 05/12/2026
**Repositório:** https://github.com/leonardo-py-dev/Folio
**Branch principal:** `main`
**Último commit:** `d6b54a8` — _fix: adiciona .npmrc com legacy-peer-deps e alinha slider ao SDK 58 para o EAS Build_

---

## 1. Resumo executivo

| Item | Status |
|---|---|
| Passos 0 a 5 do roadmap | Concluídos |
| Passo 6 (validação em aparelho + APK final) | Em andamento |
| TypeScript (`tsc --noEmit`) | Passando, sem erros |
| Testes automatizados | 7 suítes, 81 testes, todos passando |
| Development Build (EAS) | Gerado e instalado em aparelho Android |
| Código commitado / enviado ao GitHub | Sim, árvore limpa e sincronizada |

O app já cobre o fluxo completo da v1: importar PDF, ler com temas e modos de navegação, criar cadernos e notas, inserir links de página e voltar do editor para a página exata do PDF. Tudo persistido localmente em SQLite. O que falta é a validação ponta a ponta em aparelho real com PDFs grandes e a geração do APK final.

---

## 2. Stack e configuração

| Camada | Tecnologia |
|---|---|
| Runtime | Expo SDK 58 (`~58.1.1`), React Native `0.88.1`, React `19.3.0` |
| Linguagem | TypeScript `~6.0.3` (strict) |
| Navegação | Expo Router `~58.0.34` |
| Banco local | `expo-sqlite` `~58.0.18` |
| Leitura de PDF | `react-native-pdf` + `react-native-blob-util` (módulo nativo, exige dev build) |
| Build | EAS Build — perfis `development` e `preview` (APK) |
| Fontes | Newsreader, Plus Jakarta Sans, JetBrains Mono (`@expo-google-fonts/*`) |
| Testes | Jest 30 + ts-jest |

Projeto Android: `com.leonardopydev.folio`. Projeto EAS: `7637a06d-92ef-466f-9478-e08c55cf5600`.

---

## 3. Roadmap — status por passo

### Passo 0 — Fundação, Design System e Banco Local — **concluído**

- Projeto Expo + TypeScript + Expo Router inicializado.
- `eas.json` com perfis `development` (dev client, APK) e `preview` (APK).
- Design System em `src/theme/`:
  - 18 tokens de cor, espaçamento, raios e tipografia (`tokens.ts`);
  - carregamento das 3 famílias de fonte (`fonts.ts`).
- Componentes base em `src/components/`: `WorkspaceItem`, `NotebookCard`, `NoteCard`, `PageChip`, `ActionModal`, `ConfirmModal`, `SearchInput`, `FormatKey`, `EmptyState`.
- Camada SQLite:
  - `schema.ts` com versão 1, 4 tabelas e 3 índices; migrações idempotentes via `PRAGMA user_version`;
  - `repositories.ts` com `WorkspaceRepository`, `NotebookRepository`, `NoteRepository`, `PreferencesRepository`;
  - `DatabaseProvider.tsx` injetando os repositórios via contexto;
  - `client.ts` abstraindo o executor SQL.
- Utilitário único de links `pdf://page/<N>` em `src/utils/markdownLinks.ts`.
- Rotas tipadas em `src/navigation/routes.ts`.

### Passo 1 — Biblioteca e Importação Offline — **concluído**

- `expo-document-picker` para selecionar o PDF no aparelho.
- Cópia física obrigatória para o diretório privado do app (`books/<workspaceId>.pdf`) em `src/services/pdfStorage.ts` — nunca usa `content://` temporário.
- Transação criando o workspace e o caderno `"Geral"` (`is_default = 1`) em `src/features/library/importBookService.ts`.
- Biblioteca (`app/index.tsx`):
  - estados vazio e populado;
  - busca em tempo real por título;
  - seção **"Continuar lendo"** (`HeroContinueCard`);
  - lista **"Seus workspaces"** ordenada por uso recente.
- Exclusão segura (`deleteBookService.ts`): soft delete em cascata + remoção física do `.pdf`.

### Passo 2 — Workspace e Cadernos — **concluído**

- Tela de workspace (`app/workspace/[id].tsx`) com:
  - card resumo do livro (`BookSummaryCard`): tamanho salvo, progresso e CTA de continuar leitura;
  - lista de cadernos com contagem de notas;
  - menu `⋯` (`OptionsSheetModal`): renomear livro, excluir workspace, renomear/excluir caderno;
  - modal de novo caderno (`ActionModal`).

### Passo 3 — Leitor de PDF e Aparência — **concluído (validação em aparelho em andamento)**

- 1º Development Build gerado via EAS Build e instalado em Android.
- Leitor em tela cheia (`app/reader/[workspaceId].tsx`) com controles que aparecem/somem ao toque (`ReaderOverlays`).
- `PdfCanvas.tsx` resolve o módulo nativo `react-native-pdf` em runtime, com error boundary e fallback amigável quando os módulos nativos não estão presentes.
- Temas **Claro**, **Sépia** e **Escuro** (`readerThemeStyles.ts`).
- Modos **rolagem vertical** e **virada horizontal**.
- Persistência automática de `last_page`, `total_pages` e `last_opened_at` (`updateReadingProgress`).
- Bottom sheet **Aparência** (`AppearanceSheet`) salvando preferências no SQLite.
- Suporte a abrir o leitor direto em uma página: `/reader/[workspaceId]?page=N`.

### Passo 4 — Caderno, Editor Markdown e Chips `Pág. X` — **concluído**

- Lista de notas do caderno (`app/notebook/[id].tsx`) com busca e chips `Pág. X` extraídos do Markdown.
- Editor (`app/note/[id].tsx`):
  - autosave com debounce, status **Salvando…** / **Salvo**;
  - alternância **Editar / Visualizar**;
  - toolbar rolável com teclas de formatação (`MarkdownToolbar`);
  - botão fixo **`+ Pág. X`** inserindo `[Pág. N](pdf://page/N)` na posição do cursor.
- Visualizador (`MarkdownViewer`) com títulos, listas, checklists interativas, citações, código e conversão de links de página em chips clicáveis.

### Passo 5 — Ponte Leitura ↔ Anotação — **concluído**

- Bottom sheet **Caderno do livro** (`QuickNotebookSheet`) aberto a partir do leitor sem desmontar o PDF nem perder a página.
- Seletor de caderno, criação de nota vinculada à página atual e lista de notas recentes.
- Retorno `← Pág. X` do editor direto para a página exata do leitor.

### Passo 6 — Validação em Aparelho, Polimento e APK Final — **em andamento**

Já feito:

- Dev build instalado e conexão com o Metro validada no celular;
- Fluxo principal em teste manual pelo usuário.

Ainda pendente:

- [ ] Testar importação e leitura de PDFs grandes e pesados;
- [ ] Validar persistência offline após reiniciar o aparelho;
- [ ] Ajuste fino do teclado sobre a toolbar do editor;
- [ ] Conferência visual tela a tela contra o Figma;
- [ ] Geração do APK estável (`preview` ou `production`) via EAS Build;
- [ ] Checklist final da Seção 9 do `PROJECT_CONTEXT.md`.

---

## 4. Cobertura das telas (mockup Figma)

| Tela | Rota / componente | Status |
|---|---|---|
| 01 · Biblioteca | `app/index.tsx` | Implementada |
| 02 · Biblioteca vazia | `app/index.tsx` (`EmptyState`) | Implementada |
| 03 · Workspace do livro | `app/workspace/[id].tsx` | Implementada |
| 04 · Caderno (notas) | `app/notebook/[id].tsx` | Implementada |
| 05 · Leitor limpo | `app/reader/[workspaceId].tsx` | Implementada |
| 06 · Leitor com controles | `ReaderOverlays` | Implementada |
| 07 · Leitor Sépia + Aparência | `AppearanceSheet` | Implementada |
| 08 · Leitor escuro + painel Caderno | `QuickNotebookSheet` | Implementada |
| 09 · Editor Markdown | `app/note/[id].tsx` (modo Editar) | Implementada |
| 10 · Nota visualizada + chips | `MarkdownViewer` (modo Visualizar) | Implementada |
| 11 · Modais de gestão | `ActionModal`, `ConfirmModal`, `OptionsSheetModal` | Implementada |

---

## 5. Invariantes arquiteturais — conformidade

| Invariante | Situação |
|---|---|
| 1. Cópia interna obrigatória do PDF | Atendida — `pdfStorage.ts` copia para `documentDirectory/books` |
| 2. Caderno `"Geral"` automático em transação | Atendida — `importBookService.ts` + `DEFAULT_NOTEBOOK_NAME` |
| 3. Preservação da página ao abrir Caderno/Editor | Atendida — sheet sobreposto e retorno `?page=N` |
| 4. Esquema SQLite sync-ready (UUID, ISO-8601, soft delete) | Atendida — `schema.ts` |
| 5. Protocolo único de links e autosave | Atendida — `markdownLinks.ts` é a fonte única; autosave com debounce |
| 6. Exclusão segura de workspace | Atendida — soft delete em cascata + remoção do arquivo físico |

---

## 6. Testes automatizados

Resultado mais recente: **7 suítes, 81 testes, 0 falhas** (~15 s).

| Arquivo | Cobre |
|---|---|
| `__tests__/repositories.test.ts` | Camada SQLite: CRUD, soft delete, ordenação, preferências |
| `__tests__/importBookService.test.ts` | Importação de livro e exclusão de workspace |
| `__tests__/pdfStorage.test.ts` | Cópia/remoção de PDF e rotas de navegação |
| `__tests__/markdownLinks.test.ts` | Parsing e formatação de `pdf://page/<N>` e metadados de capa |
| `__tests__/markdownEditor.test.ts` | Comandos da toolbar Markdown e inserção de links |
| `__tests__/readerState.test.ts` | Paletas de tema do leitor |
| `__tests__/formatters.test.ts` | Formatadores de data, tamanho e progresso |

Observação: os testes cobrem domínio, repositórios e serviços com SQLite real. Não há testes E2E de UI nem testes instrumentados no aparelho.

---

## 7. Verificações executadas

```powershell
npm run typecheck   # tsc --noEmit — sem erros
npm test            # 7 suítes, 81 testes passando
```

---

## 8. Como rodar o projeto

```powershell
# dependências
npm install

# dev server (com o dev build já instalado no celular)
npx expo start

# checagem de tipos
npm run typecheck

# testes
npm test

# gerar novo dev build Android
npx eas build --profile development --platform android

# gerar APK de preview
npx eas build --profile preview --platform android
```

### Conexão do celular com o dev server (Windows)

Se o celular não conectar ao escanear o QR code, o problema mais comum é o firewall do Windows bloqueando o `node.exe` na porta 8081 quando a rede está classificada como **Pública**. Correção aplicada nesta máquina:

```powershell
# Executar em PowerShell como Administrador
Set-NetConnectionProfile -InterfaceAlias "Ethernet" -NetworkCategory Private
New-NetFirewallRule -DisplayName "Expo Metro TCP 8081" -Direction Inbound -Protocol TCP -LocalPort 8081 -Action Allow -Profile Private
New-NetFirewallRule -DisplayName "Expo Metro UDP 8081" -Direction Inbound -Protocol UDP -LocalPort 8081 -Action Allow -Profile Private
```

Também confirme que o celular está no mesmo Wi-Fi do PC e que o roteador não tem isolamento de clientes (AP isolation) ativo.

---

## 9. Pendências e riscos conhecidos

| Item | Tipo | Observação |
|---|---|---|
| Validação em aparelho com PDFs grandes | Pendência do Passo 6 | Ainda não registrada formalmente |
| Persistência após reinício do aparelho | Pendência do Passo 6 | Precisa de teste manual |
| APK final (`preview`/`production`) | Pendência do Passo 6 | Dev build já existe |
| Testes E2E / instrumentados | Fora do escopo atual | Cobertura é de domínio e serviços |
| Sincronização com o PC | Fora da v1 | Esquema já preparado (UUID, timestamps, soft delete) |
| iOS | Fora da v1 | Base Expo não impede no futuro |
| Publicação na Play Store | Fora do escopo | Distribuição pessoal via APK |
| `react-native-pdf` em Expo Go | Limitação esperada | Exige dev build; há fallback na UI |

---

## 10. Próximos passos sugeridos

1. Concluir o checklist do Passo 6 em aparelho real (PDFs grandes, reinício, teclado).
2. Comparar tela a tela com os `nodeId` do Figma e ajustar espaçamento/tipografia.
3. Gerar o APK `preview` e validar a instalação limpa (sem Metro).
4. Se tudo passar, gerar o APK `production` e encerrar a v1.
5. Planejar a fase 2 (sincronização com o PC) usando o esquema sync-ready já existente.
