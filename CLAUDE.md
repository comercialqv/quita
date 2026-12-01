# Quita — regras para qualquer IA que mexer neste repositório

Quita é o controle de parcelamentos da Queiroz & Venâncio. Dono: Lucas (não programa). Siga `docs/PROMPT-MANUTENCAO.md` em toda tarefa; aqui vai o resumo.

- **Antes de mudar qualquer coisa:** `node testes/funcional.js` e `node testes/varredura.js`. Depois de mudar: os dois de novo, 0 falhas.
- **Mês:** nunca escreva mês fixo no código. Use `VM.competencia`, `mesAtualCli()`, `ultimosMeses()`, `prazoDoMes()`, `mesesDoExport()`.
- **Dados reais:** não use para teste, não copie para arquivos. Use `testes/dados-ficticios.js`.
- **Nada de e-mail, rodada do Serpro (paga), emissão de guia ou exclusão de verdade** durante testes.
- **Tabelas que crescem:** leia com `lerTudo()` (o Supabase corta em 1000 linhas por pedido).
- **Perfis:** `admin` / `operador` / `leitura` em `private.membros`; a tela usa `public.meu_papel()` e `PODE.*`. Segurança de verdade = RLS + script do Google.
- **Entrega:** branch + pull request. Nada direto em `main` sem aprovação do Lucas. Migração de banco só com aprovação.
- **Fonte:** o `index.html` é gerado por `node build.js` a partir de `Quita.src.html`. Se a fonte ainda não estiver no repositório, peça ao Lucas antes de gerar de novo, para não apagar correções feitas direto no `index.html`.
- Textos em português do Brasil, curtos e sem jargão. Padrão visual: skill `interface-produto-qv`.

## Histórico
- 01/12/2026 — Revisão de dezembro: meses (Excel com meses escolhidos, prazo do mês aberto, virada automática), Planilha sem limite de 1000 anotações, celular/tablet, perfis, textos da planilha antiga, botões sem ação, testes automáticos e workflow mensal.
