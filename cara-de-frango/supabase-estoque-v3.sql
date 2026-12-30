begin;
create table if not exists public.estoque_trava (id int primary key default 1 check (id = 1), aberto boolean not null);
insert into public.estoque_trava (aberto)
select exists (select 1 from public.assados where dia = (now() at time zone 'America/Fortaleza')::date and fechado)
  or not exists (select 1 from public.pedidos where (criado_em at time zone 'America/Fortaleza')::date = (now() at time zone 'America/Fortaleza')::date)
on conflict (id) do nothing;

create table if not exists public.estoque_log (
  id bigint generated always as identity primary key,
  lancamento uuid, descricao text not null, autor text not null default '',
  criado_em timestamptz not null default now()
);
alter table public.estoque_trava enable row level security;
alter table public.estoque_log enable row level security;
revoke all on public.estoque_trava, public.estoque_log from anon, authenticated;
grant select on public.estoque_trava, public.estoque_log to authenticated;
drop policy if exists "equipe ve trava" on public.estoque_trava;
create policy "equipe ve trava" on public.estoque_trava for select to authenticated
  using (exists (select 1 from public.equipe e where e.user_id = (select auth.uid())));
drop policy if exists "equipe ve log" on public.estoque_log;
create policy "equipe ve log" on public.estoque_log for select to authenticated
  using (exists (select 1 from public.equipe e where e.user_id = (select auth.uid())));
-- O estoque só muda pelas funções abaixo e pelos pedidos.
revoke update on public.estoque from authenticated;

-- A primeira venda trava os lançamentos (o nome faz rodar antes da baixa do estoque).
create or replace function public.travar_estoque() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.estoque_trava set aberto = false where id = 1;
  return null;
end $$;
drop trigger if exists pedidos_a_trava on public.pedidos;
create trigger pedidos_a_trava after insert on public.pedidos
for each row execute function public.travar_estoque();

create or replace function public.lancar_estoque(p_id uuid, p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare eu public.equipe; livre boolean; r public.estoque; v numeric; somar boolean;
begin
  select * into eu from public.equipe where user_id = auth.uid();
  if eu.user_id is null then raise exception 'Sem permissão.'; end if;
  select aberto into livre from public.estoque_trava where id = 1 for update;
  if exists (select 1 from public.estoque_log where lancamento = p_id) then return; end if;
  if not livre then raise exception 'TRAVADO'; end if;
  for r in select * from public.estoque where p ? item order by item for update loop
    v := (p->r.item->>'valor')::numeric; somar := (p->r.item->>'somar')::boolean;
    if v is null or v < 0 or somar is null then raise exception 'Valor inválido.'; end if;
    update public.estoque set
      quantidade = case when somar then coalesce(r.quantidade, 0) + r.sobra + v else v end,
      entrada = case when somar then r.entrada + r.sobra + v
                else greatest(r.entrada - coalesce(r.quantidade, 0) + v, 0) end,
      sobra = 0
    where item = r.item;
    insert into public.estoque_log (lancamento, descricao, autor) values (p_id,
      r.item || case when somar then ': somou ' || v || ', ficou ' || (coalesce(r.quantidade, 0) + r.sobra + v)
                else ': definido como ' || v end, eu.nome);
  end loop;
end $$;

create or replace function public.liberar_estoque(p_motivo text) returns void
language plpgsql security definer set search_path = '' as $$
declare eu public.equipe;
begin
  select * into eu from public.equipe where user_id = auth.uid();
  if eu.dono is not true then raise exception 'Só o dono pode liberar.'; end if;
  if length(trim(coalesce(p_motivo, ''))) < 3 then raise exception 'Informe o motivo.'; end if;
  update public.estoque_trava set aberto = true where id = 1;
  insert into public.estoque_log (descricao, autor) values ('Liberado: ' || trim(p_motivo), eu.nome);
end $$;

create or replace function public.fechar_estoque(p_dia date) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.equipe where user_id = auth.uid() and dono) then raise exception 'Sem permissão.'; end if;
  if not exists (select 1 from public.fechamentos where dia = p_dia) then raise exception 'Feche o caixa antes do estoque.'; end if;
  update public.estoque_trava set aberto = true where id = 1;
  update public.estoque set sobra = greatest(sobra + quantidade, 0), quantidade = 0 where quantidade is not null;
  update public.fechamentos f set estoque = (
    select coalesce(jsonb_object_agg(e.item, jsonb_build_object(
      'assado', coalesce((f.estoque->e.item->>'assado')::numeric, 0) + e.entrada, 'sobra', e.sobra)), '{}'::jsonb)
    from public.estoque e where e.quantidade is not null)
  where f.dia = p_dia;
  update public.estoque set entrada = 0 where quantidade is not null;
end $$;

revoke execute on function public.lancar_estoque(uuid, jsonb), public.liberar_estoque(text), public.fechar_estoque(date) from public, anon;
grant execute on function public.lancar_estoque(uuid, jsonb), public.liberar_estoque(text), public.fechar_estoque(date) to authenticated;
do $$ begin
  alter publication supabase_realtime add table public.estoque_trava;
exception when duplicate_object then null;
end $$;
commit;
