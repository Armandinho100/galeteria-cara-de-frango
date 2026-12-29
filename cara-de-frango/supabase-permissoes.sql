begin;
alter table public.equipe add column if not exists dono boolean not null default false;
alter table public.pedidos add column if not exists telefone text not null default '';

-- TROQUE o texto abaixo pelo e-mail do dono.
update public.equipe set dono = true
where user_id = (select id from auth.users where email = 'EMAIL_DO_DONO');

do $$ begin
  if not exists (select 1 from public.equipe where dono) then
    raise exception 'Nenhum dono definido: confira o e-mail.';
  end if;
end $$;

drop policy "equipe usa produtos" on public.produtos;
create policy "equipe ve produtos" on public.produtos for select to authenticated
  using (exists (select 1 from public.equipe e where e.user_id = (select auth.uid())));
create policy "dono cria produtos" on public.produtos for insert to authenticated
  with check (exists (select 1 from public.equipe e where e.user_id = (select auth.uid()) and e.dono));
create policy "dono altera produtos" on public.produtos for update to authenticated
  using (exists (select 1 from public.equipe e where e.user_id = (select auth.uid()) and e.dono))
  with check (exists (select 1 from public.equipe e where e.user_id = (select auth.uid()) and e.dono));
commit;
