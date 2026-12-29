begin;
alter table public.equipe add column if not exists admin boolean not null default false;

update public.equipe set admin = true, dono = true where user_id in (
  select id from auth.users where email in ('armandofurtado3@gmail.com', 'jhonatandejesus199777@gmail.com'));
do $$ begin
  if (select count(*) from public.equipe where admin) < 2 then
    raise exception 'Os dois administradores nao foram encontrados.';
  end if;
end $$;

-- Só donos fecham o dia e veem os fechamentos.
drop policy "equipe usa fechamentos" on public.fechamentos;
create policy "dono usa fechamentos" on public.fechamentos for all to authenticated
  using (exists (select 1 from public.equipe e where e.user_id = (select auth.uid()) and e.dono))
  with check (exists (select 1 from public.equipe e where e.user_id = (select auth.uid()) and e.dono));

-- Balconista não exclui pedido já pago.
drop policy "equipe usa pedidos" on public.pedidos;
create policy "equipe ve pedidos" on public.pedidos for select to authenticated
  using (exists (select 1 from public.equipe e where e.user_id = (select auth.uid())));
create policy "equipe cria pedidos" on public.pedidos for insert to authenticated
  with check (exists (select 1 from public.equipe e where e.user_id = (select auth.uid())));
create policy "equipe altera pedidos" on public.pedidos for update to authenticated
  using (exists (select 1 from public.equipe e where e.user_id = (select auth.uid())))
  with check (exists (select 1 from public.equipe e where e.user_id = (select auth.uid())));
create policy "exclui pedidos" on public.pedidos for delete to authenticated
  using (exists (select 1 from public.equipe e where e.user_id = (select auth.uid()) and (e.dono or pedidos.pagamento is null)));
commit;
