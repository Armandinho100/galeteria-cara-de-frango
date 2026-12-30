begin;
create table if not exists public.estoque (
  item text primary key,
  quantidade numeric(8,1),              -- disponível agora (vazio = sem controle)
  sobra numeric(8,1) not null default 0,   -- guardado no último fechamento
  entrada numeric(8,1) not null default 0, -- total disponibilizado desde o fechamento
  lancamento uuid
);
alter table public.estoque enable row level security;
revoke all on public.estoque from anon, authenticated;
grant select, update on public.estoque to authenticated;
drop policy if exists "equipe usa estoque" on public.estoque;
create policy "equipe usa estoque" on public.estoque for all to authenticated
  using (exists (select 1 from public.equipe e where e.user_id = (select auth.uid())))
  with check (exists (select 1 from public.equipe e where e.user_id = (select auth.uid())));

-- Quantas unidades de um item há no pedido (banda vale meio).
create or replace function public.unidades(itens jsonb, nome text) returns numeric
language sql immutable set search_path = '' as $$
  select coalesce(sum((i->>'qty')::numeric * case when i->>'name' like '%banda' then 0.5 else 1 end), 0)
  from jsonb_array_elements(coalesce(itens, '[]'::jsonb)) i
  where i->>'name' like nome || '%'
$$;

-- Começa com o que existe hoje. Rodar de novo não altera os números.
do $$
declare hoje date := (now() at time zone 'America/Fortaleza')::date; a public.assados; k text; v numeric; s numeric;
begin
  select * into a from public.assados where dia = hoje;
  foreach k in array array['Galeto', 'Peixe', 'Farofa'] loop
    v := null; s := 0;
    if a.dia is not null and not a.fechado and k <> 'Farofa' then
      v := case k when 'Galeto' then a.galeto else a.peixe end;
      v := v - (select coalesce(sum(public.unidades(itens, k)), 0) from public.pedidos
                where (criado_em at time zone 'America/Fortaleza')::date = hoje);
    elsif k <> 'Farofa' then
      select (estoque->k->>'sobra')::numeric into s from public.fechamentos
      where estoque->k->>'sobra' is not null order by dia desc limit 1;
      if s is not null then v := 0; end if;
    end if;
    insert into public.estoque (item, quantidade, sobra, entrada)
    values (k, v, greatest(coalesce(s, 0), 0), greatest(coalesce(v, 0), 0)) on conflict (item) do nothing;
  end loop;
end $$;

-- O banco desconta e devolve o estoque a cada pedido criado, editado ou excluído.
create or replace function public.baixar_estoque() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.estoque; d numeric; q numeric; usa numeric;
begin
  -- Mexer em pedido de outro dia não altera o estoque de hoje.
  if tg_op <> 'INSERT' and (old.criado_em at time zone 'America/Fortaleza')::date
      < (now() at time zone 'America/Fortaleza')::date then
    return null;
  end if;
  for r in select * from public.estoque where quantidade is not null order by item for update loop
    d := case when tg_op = 'DELETE' then 0 else public.unidades(new.itens, r.item) end
       - case when tg_op = 'INSERT' then 0 else public.unidades(old.itens, r.item) end;
    continue when d = 0;
    q := r.quantidade - d; usa := 0;
    if q < 0 and r.sobra > 0 then usa := least(r.sobra, -q); q := q + usa; end if;
    update public.estoque set quantidade = q, sobra = sobra - usa where item = r.item;
  end loop;
  return null;
end $$;
drop trigger if exists pedidos_estoque on public.pedidos;
create trigger pedidos_estoque after insert or update or delete on public.pedidos
for each row execute function public.baixar_estoque();

-- Lançamento: somar = o que há + a sobra + o novo. Senão, passa a valer só o número digitado.
-- O mesmo p_id nunca é aplicado duas vezes.
create or replace function public.lancar_estoque(p_id uuid, p jsonb) returns void
language sql security invoker set search_path = '' as $$
  update public.estoque e set
    quantidade = case when (p->e.item->>'somar')::boolean
      then coalesce(e.quantidade, 0) + e.sobra + (p->e.item->>'valor')::numeric
      else (p->e.item->>'valor')::numeric end,
    entrada = case when (p->e.item->>'somar')::boolean
      then e.entrada + e.sobra + (p->e.item->>'valor')::numeric
      else greatest(e.entrada - coalesce(e.quantidade, 0) + (p->e.item->>'valor')::numeric, 0) end,
    sobra = 0,
    lancamento = p_id
  where p ? e.item and (p->e.item->>'valor')::numeric >= 0 and e.lancamento is distinct from p_id
$$;

-- Fechamento: guarda a sobra, zera o estoque e registra no dia. Pode repetir sem perder nada.
create or replace function public.fechar_estoque(p_dia date) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if not exists (select 1 from public.fechamentos where dia = p_dia) then
    raise exception 'Feche o caixa antes do estoque.';
  end if;
  update public.estoque set sobra = greatest(sobra + quantidade, 0), quantidade = 0
  where quantidade is not null;
  update public.fechamentos f set estoque = (
    select coalesce(jsonb_object_agg(e.item, jsonb_build_object(
      'assado', coalesce((f.estoque->e.item->>'assado')::numeric, 0) + e.entrada,
      'sobra', e.sobra)), '{}'::jsonb)
    from public.estoque e where e.quantidade is not null)
  where f.dia = p_dia;
  update public.estoque set entrada = 0 where quantidade is not null;
end $$;

revoke execute on function public.lancar_estoque(uuid, jsonb), public.fechar_estoque(date) from public, anon;
grant execute on function public.lancar_estoque(uuid, jsonb), public.fechar_estoque(date) to authenticated;

do $$ begin
  alter publication supabase_realtime add table public.estoque;
exception when duplicate_object then null;
end $$;
commit;
