-- JÁ APLICADA em 01/12/2026.
-- Devolve o perfil (admin | operador | leitura) de quem está logado; null se não for membro.
-- A tela usa isso para esconder e bloquear o que o perfil não pode fazer.
create or replace function public.meu_papel()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select m.papel from private.membros m where m.user_id = (select auth.uid());
$$;
revoke all on function public.meu_papel() from public, anon;
grant execute on function public.meu_papel() to authenticated;
