# Quita — site

Tela do Quita (controle de parcelamentos da Q&V). Login pelo Supabase; os dados só aparecem para usuários cadastrados.
Gerado por `node build.js` a partir de `Quita.src.html`. Não há chave secreta aqui: a chave do Supabase neste arquivo é a pública (publishable).

Software proprietário — ver `LICENSE`. © 2026 Lucas Queiroz Gedião / Queiroz & Venâncio.

## Testes
```bash
npm i --no-save playwright && npx playwright install chromium
node testes/funcional.js          # meses, virada de mês/ano, Excel, perfis, botões sem ação
node testes/varredura.js          # todas as telas em celular, tablet e notebook; prints em testes/saida/
```
Rodam sozinhos no GitHub a cada mudança e todo dia 1º (`.github/workflows/testes.yml`).

## Manutenção
Ver `CLAUDE.md` e `docs/PROMPT-MANUTENCAO.md`.
