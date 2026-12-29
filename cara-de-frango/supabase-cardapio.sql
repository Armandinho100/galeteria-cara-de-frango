begin;
create table public.produtos (
  nome text primary key check (length(trim(nome)) > 0),
  preco numeric(10,2) not null check (preco >= 0),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
alter table public.produtos enable row level security;
revoke all on public.produtos from anon, authenticated;
grant select, insert, update on public.produtos to authenticated;
create policy "equipe usa produtos" on public.produtos for all to authenticated
  using (exists (select 1 from public.equipe e where e.user_id = (select auth.uid())))
  with check (exists (select 1 from public.equipe e where e.user_id = (select auth.uid())));
insert into public.produtos (nome, preco) values
  ('Galeto inteiro', 45), ('Galeto banda', 25), ('Peixe inteiro', 45),
  ('Peixe banda', 25), ('Toscana', 2), ('Farofa', 4);
alter publication supabase_realtime add table public.produtos;
commit;
