# Backup e recuperação

Estado em 2026-10-31. Só vale o que está marcado como verificado.

## O que existe e foi verificado
- `pnpm backup:check` (`scripts/backup-restore-check.mjs`): faz dump do banco de teste, restaura em um banco descartável e compara contagens por tabela, número de políticas e flags de RLS. Última execução: PASS.
- Observação: rodado ao mesmo tempo que a suíte da API, o script deu FAIL porque o banco mudou entre o dump e a conferência. Rode sempre isolado.

## Backup completo (banco + anexos) — `pnpm backup`
- Gera `backups/completo-<banco>-<data>/` com `banco.dump`, a pasta `anexos/` e `manifesto.json` (SHA-256 do dump e de cada anexo, contagens por tabela). Nunca sobrescreve.
- Duas execuções no mesmo segundo recebem sufixos diferentes (`-2`, `-3`, ...); a pasta é criada sem sobrescrever.
- Na hora, confere que **todo anexo registrado no banco** (inclusive excluído logicamente) existe na cópia com o tamanho e o SHA-256 gravados no banco; arquivos sem registro são avisados (órfãos) e copiados.
- `pnpm backup:verify backups/<pasta>`: confere o manifesto, restaura o dump num banco descartável (sem tocar no real) e compara as contagens. Reprova backup adulterado, anexo alterado ou removido.
- Testado por `apps/api/tests/backup.test.ts` (6 testes) e por mutação (4 de 4 mortas).
- Para o sistema instalado, o banco é `reparo360_dev` e os anexos ficam em `STORAGE_DIR` do `.env`.

## Por que o backup ainda usa o superusuário `postgres`
- O dump, as leituras de conferência (contagens e anexos) e o `pg_restore` da verificação usam o papel `postgres`. O `reparo_migrator` não serve para isso: as tabelas usam `FORCE ROW LEVEL SECURITY` e o migrador, sendo dono delas, continua sujeito às políticas. Sem `app.tenant_id`, ele lê zero linhas; um dump com `row_security = off` falha, e uma restauração por ele esbarraria no `WITH CHECK`.
- Isso está coberto por teste: `packages/database/tests/helpers.ts` documenta que "o FORCE RLS vale também para o dono, então até o migrador precisa informar o contexto de cada tenant".
- A alternativa de menor privilégio é um papel dedicado só de leitura com `BYPASSRLS` (e o `pg_dump`/`pg_restore` restritos a ele). É uma decisão de segurança em aberto (P-14), não implementada.
- O superusuário só é usado no contêiner local do `docker-compose.yml`; a API continua conectando com `reparo_app` (NOBYPASSRLS).

## Backup cifrado — `BACKUP_PASSPHRASE=... pnpm backup --encrypt`
- AES-256-GCM em cada arquivo (banco e anexos), chave derivada da senha com scrypt (sal aleatório guardado no manifesto, junto de uma marca que recusa senha errada antes de mexer em qualquer arquivo). Nenhum arquivo em claro sobra na pasta; qualquer byte alterado é detectado.
- A senha vai **só por variável de ambiente** (mínimo de 12 caracteres), nunca em argumento nem no manifesto. **Quem perde a senha perde o backup: não há recuperação.**
- `BACKUP_PASSPHRASE=... pnpm backup:verify <pasta>` decifra numa área temporária (apagada no fim), confere SHA-256 e restaura num banco descartável.
- O manifesto continua em claro: mostra nomes de arquivos de anexo (identificadores), tamanhos, SHA-256 do conteúdo e contagens por tabela. Não mostra conteúdo.
- **Limite do SHA-256:** ele detecta corrupção acidental (bit rot, cópia truncada, arquivo trocado por engano) e comparação divergente entre banco e anexos. Não prova autenticidade: quem puder reescrever o dump/anexos **e** o manifesto juntos pode recalcular os hashes. Contra adulteração coordenada seria preciso assinatura com chave guardada fora do backup ou armazenamento imutável (SEC-016, P-14).
- Testado por `backup-encrypted.test.ts` (5 testes) e 4 mutações mortas. Não testado: desempenho com backups de vários GB (os arquivos são processados em fluxo, mas não medi).

## O que NÃO está coberto (lacunas reais)
1. ~~Anexos fora do backup~~ **Resolvido** por `pnpm backup` (acima). Continua: a cópia fica no mesmo computador até você levá-la a outro lugar; não há agendamento automático.
2. **Restauração por empresa** (restaurar só a empresa A sem tocar na B): **NOT_IMPLEMENTED**. A restauração é do banco inteiro; restaurar uma empresa exigiria uma ferramenta própria de exportação e reimportação por tenant.
3. **Imutabilidade do backup** (SEC-016) depende de onde ele for guardado (P-14 / P-01): NOT_IMPLEMENTED. A criptografia existe, mas é opcional (`--encrypt`); sem ela o backup fica em claro.
4. **RPO e RTO** (quanto de dado se aceita perder e em quanto tempo se volta) ficam em aberto em P-14. Sem esses números não há meta a verificar.
5. **Teste periódico de restauração** não está agendado; só roda manualmente.

## Procedimento manual (banco)
1. `pg_dump` no formato custom como `postgres` (ver a seção acima; o migrador é barrado pelo FORCE RLS), nunca com o papel da aplicação.
2. Restaurar em banco novo (`createdb` + `pg_restore`), subir a API apontando para ele e rodar `pnpm backup:check` como conferência.
3. Copiar `STORAGE_DIR` junto, no mesmo instante lógico do dump (aceita-se pequena diferença; arquivos novos sem linha no banco são inofensivos, linha sem arquivo não).
4. Conferir que a aplicação conecta com o papel `reparo_app` (NOBYPASSRLS) depois da restauração.
