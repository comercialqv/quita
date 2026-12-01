-- AINDA NÃO APLICADA. Aplicar só com aprovação do Lucas e DEPOIS que o script do Google
-- (Apps Script) estiver checando o perfil em cada ação (ver CLAUDE.md, seção Perfis).
--
-- Perfis:
--   admin    : tudo (hoje só o Lucas)
--   operador : lê tudo; anota o mês (tabela anotacoes). Marcar envio e anexar guia passam pelo script do Google.
--   leitura  : só lê
-- Hoje o banco só conhece "admin" e "qualquer membro = leitura". Esta migração cria o "operador".

alter table private.membros
  add constraint membros_papel_ok check (papel in ('admin', 'operador', 'leitura')) not valid;
alter table private.membros validate constraint membros_papel_ok;

create or replace function private.operador()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from private.membros m where m.user_id = (select auth.uid()) and m.papel in ('admin', 'operador'));
$$;

-- anotações do mês: operador pode incluir, alterar e limpar
drop policy if exists anotacoes_incluir on public.anotacoes;
drop policy if exists anotacoes_alterar on public.anotacoes;
drop policy if exists anotacoes_apagar on public.anotacoes;
create policy anotacoes_incluir on public.anotacoes for insert to authenticated with check ((select private.operador()));
create policy anotacoes_alterar on public.anotacoes for update to authenticated using ((select private.operador())) with check ((select private.operador()));
create policy anotacoes_apagar on public.anotacoes for delete to authenticated using ((select private.operador()));

-- endurecimento: ninguém de fora do servidor precisa de TRUNCATE nas tabelas
revoke truncate on all tables in schema public from anon, authenticated;

-- Para criar um colaborador (depois de convidar o e-mail em Authentication > Users):
--   insert into private.membros (user_id, email, papel)
--   select id, email, 'operador' from auth.users where email = 'colaborador@queirozvenancio.com.br';
