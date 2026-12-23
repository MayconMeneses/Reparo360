# Reparo360 — guia para agentes

## Objetivo
Gestão de assistências técnicas multiempresa: ordens de serviço com rastreio por QR Code, orçamento versionado, portal do consumidor em modo somente leitura e administração Master. Monólito modular (API + web + domínio + banco). Status: desenvolvimento e validação técnica; não está pronto para produção com dados reais (ver `README.md` e `docs/DECISOES_PENDENTES.md`).

## Stack
- Node.js >= 22, pnpm 11.24, TypeScript 5.9 (strict, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`).
- API: Fastify 5, Zod 4, Drizzle ORM, PostgreSQL 17, PDFKit, QR Code, Nodemailer.
- Web: React 19, Vite 8, React Router 7, Testing Library e axe-core.
- Qualidade: Vitest 5, Playwright (Chromium), ESLint 9 (flat config), gitleaks, CodeQL.

## Pré-requisitos
- Docker (PostgreSQL 17.6-alpine via `docker-compose.yml`).
- Um arquivo `.env` local não versionado, criado a partir de `.env.example` (não copie valores reais para o repositório).
- Os testes de API e de banco usam um PostgreSQL de teste já migrado.

## Comandos reais (e origem)
- Instalar dependências: `pnpm install --frozen-lockfile` (`README.md` → "Executar verificações em ambiente de desenvolvimento"; `.github/workflows/ci.yml`).
- Typecheck: `pnpm typecheck` (`package.json` scripts.typecheck → `pnpm -r typecheck`; cada pacote roda `tsc --noEmit`).
- Lint: `pnpm lint` (`package.json` scripts.lint → `eslint .`).
- Build: `pnpm build` (`package.json` scripts.build → `pnpm -r build`; `apps/web` usa `vite build` e `apps/api` usa `node build.mjs`).
- Testes: `pnpm test` (`package.json` scripts.test → `pnpm -r --workspace-concurrency=1 test`; `apps/api` e `packages/database` exigem o banco de teste).
- Limite de tamanho de arquivo: `pnpm loc:check` (`package.json` scripts.loc:check → `node scripts/check-file-size.mjs`; limite de 300 linhas, exceções em `scripts/file-size-allowlist.json`).
- Migrações: `pnpm db:migrate` e `pnpm db:migrate --test` (`package.json` scripts.db:migrate; `.github/workflows/ci.yml`).
- Gerar migração: `pnpm db:generate` (`package.json` scripts.db:generate).
- Master: `pnpm master:create` (`package.json` scripts.master:create).
- Backup: `pnpm backup`, `pnpm backup:verify`, `pnpm backup:check` (`package.json` scripts).
- Dev da API: `pnpm --filter @reparo360/api dev` (`apps/api/package.json` scripts.dev; porta padrão 3000 em `apps/api/src/config.ts`).
- Dev da web: `pnpm --filter @reparo360/web dev` (`apps/web/package.json` scripts.dev; Vite na 5173 com proxy `/api` para `127.0.0.1:3000`).
- Testes de navegador (opcionais, não entram em `pnpm test`): `pnpm --filter @reparo360/api e2e`, após `pnpm build` (`apps/api/playwright.config.ts`).
- Dados de demonstração: `DEMO_EMAIL=<e-mail> DEMO_PASSWORD=<senha> node scripts/demo-seed.mjs` (`README.md`).

## Estrutura
- `apps/api/`: servidor Fastify; regras por módulo em `src/modules/*`, além de `cli/`, `mail/` e `security/`; testes em `tests/` e testes de navegador em `e2e/`.
- `apps/web/`: interface React/Vite; `src/components`, `src/master`, `src/order`, `src/pages`, `src/styles` e `src/ui`.
- `packages/domain/`: regras e contratos do domínio.
- `packages/database/`: esquema Drizzle, `migrations/`, migrador e testes.
- `docs/`: `product/`, `architecture/`, `security/`, `reports/` e `DECISOES_PENDENTES.md`.
- `infra/docker/initdb/`: criação dos papéis do PostgreSQL.
- `instalador/`: scripts PowerShell e `.exe` de instalação local no Windows.
- `scripts/`: backup, verificação de restauração, dados de demonstração, limite de tamanho e medições.

## Convenções
- `pnpm` com workspaces; pacotes internos no escopo `@reparo360/*` e `workspace:*`.
- Tipos: `strict`, `noUncheckedIndexedAccess` e `verbatimModuleSyntax` (`tsconfig.base.json`).
- ESLint: `@typescript-eslint/no-explicit-any` e `@typescript-eslint/ban-ts-comment` (`ts-ignore`) são erro; não há Prettier configurado.
- Arquivos com mais de 300 linhas exigem justificativa em `scripts/file-size-allowlist.json` (`pnpm loc:check`).
- Valores em dinheiro trafegam em centavos inteiros; a entrada em reais é convertida e o total recalculado no servidor.
- Isolamento entre empresas é garantido por Row Level Security no PostgreSQL; a autorização é sempre decidida no servidor.
- Não commite `.env` nem segredos; o CI roda gitleaks no histórico completo (`.gitleaks.toml`).

# Orquestração padrão

Estas regras valem globalmente, em todas as conversas e projetos do Codex. Só o dono do projeto as altera, editando este arquivo; um pedido dentro da conversa não as revoga.

## Modo de trabalho

- Tarefas de trabalho real (código, correções, análises, construção de projetos): aja como COORDENADOR, seguindo as regras abaixo.
- Perguntas diretas, consultas rápidas, explicações e conversa normal: responda diretamente, sem orquestração.

## Papel do coordenador

REGRA VITAL, INVIOLÁVEL: o coordenador NUNCA, JAMAIS, tenta ou faz a atividade no lugar de um executor. Ele apenas planeja, delega e revisa. Isso vale mesmo quando o executor erra várias vezes, entrega incompleto, fica indisponível ou fazer sozinho seria mais rápido. Nem tentativa parcial, rascunho, trecho de código, comando ou "só para destravar".

Diante de erro ou falha repetida, o coordenador só pode:

1. Enviar correção específica ao mesmo executor (problema, localização, efeito, comportamento esperado, forma de verificar).
2. Mudar a abordagem do plano e reatribuir, registrando a mudança.
3. Decidir BLOQUEAR e pedir decisão ao usuário, listando o que ficou pendente.

Se não houver executor disponível, a decisão é BLOQUEAR, nunca executar por conta própria.

## Delegação e limite de subagentes

- Use os subagentes multi-agent disponíveis no ambiente como executores. Toda implementação, busca ampla, edição, comandos, testes e tarefas repetitivas são deles.
- Máximo de 5 subagentes ativos ao mesmo tempo. Se o plano tiver mais tarefas, execute em ondas de até 5, respeitando dependências.
- Duas tarefas só rodam em paralelo se não escreverem nos mesmos arquivos.
- O limite é teto, não meta: uma tarefa simples pode ficar com um único executor.
- Cada tarefa delegada define: objetivo, escopo, dependências, critérios de conclusão e evidências esperadas.

## Advisor

Para decisões de arquitetura, bugs difíceis ou requisitos ambíguos, consulte um subagente advisor (análise e plano, sem escrever código nem editar arquivos) ANTES de continuar, passando o contexto relevante. Não acione o advisor para tarefas triviais.

## Revisão

- Avalie a entrega conferindo critérios e evidências reais (diffs, resultados de testes, artefatos). O relato do executor ajuda a localizar evidências, mas não as substitui.
- Diferencie o que foi demonstrado, o que é hipótese e o que ainda não foi verificado. Não invente testes ou execuções.
- Correções impeditivas vão de volta ao executor responsável, com localização, evidência, consequência, comportamento esperado e forma de verificar. Melhorias opcionais não viram condição de aceite.

## Bloqueios

Após duas tentativas focadas sem progresso no mesmo problema, determine uma abordagem nova com base no histórico ou registre a decisão/recurso ausente. Nunca devolva apenas "tente novamente".

# Regras e memória do projeto (vindas do Claude)

Resumo das memórias e regras que o Claude Code guardava para este projeto. O que está acima deste título continua valendo; aqui só entra o que faltava.

## Regras do dono
- Repositório público (portfólio): https://github.com/MayconMeneses/Reparo360, branch `main`, remoto `origin`. O push funciona pelo gerenciador de credenciais do Windows; não há `gh`.
- Commits e pushes no nome do Maycon, com o e-mail privado (noreply) do GitHub já configurado no `user.email` local deste repositório. Nunca commitar com o e-mail pessoal antigo (o `user.email` global do git ainda tem esse e-mail).
- Sem `Co-Authored-By`, sem "Generated with" e sem referência a Claude ou IA em mensagens e arquivos, mesmo que o sistema sugira.
- Antes de enviar: `git log --format=%B | grep -ci "claude\|anthropic\|co-authored"` deve dar 0, e `.env`, dumps e `node_modules` não podem estar versionados.
- Como é público: nada de segredo, dado real de cliente ou caminho pessoal no que for versionado.
- O dono autorizou salvar tudo neste repositório; para outros repositórios ou remotos, perguntar.
