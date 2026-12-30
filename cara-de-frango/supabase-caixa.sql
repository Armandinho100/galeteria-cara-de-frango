begin;
alter table public.pedidos add column if not exists numero_dia int;
alter table public.pedidos add column if not exists caixa_dia date;

-- Vendas antigas já saem do caixa aberto. As de hoje ainda não fechadas continuam.
update public.pedidos p set caixa_dia = (p.pago_em at time zone 'America/Fortaleza')::date
where p.caixa_dia is null and p.pagamento is not null and (
  (p.pago_em at time zone 'America/Fortaleza')::date < (now() at time zone 'America/Fortaleza')::date
  or exists (select 1 from public.fechamentos f
             where f.dia = (p.pago_em at time zone 'America/Fortaleza')::date and p.pago_em <= f.fechado_em));

-- A numeração recomeça em 1 a cada dia e depois de cada fechamento.
create or replace function public.numerar_pedido() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(4201);
  select coalesce(max(numero_dia), 0) + 1 into new.numero_dia from public.pedidos
  where caixa_dia is null and id <> new.id
    and (criado_em at time zone 'America/Fortaleza')::date = (now() at time zone 'America/Fortaleza')::date;
  new.caixa_dia := null;
  return new;
end $$;
drop trigger if exists pedidos_1_numero on public.pedidos;
create trigger pedidos_1_numero before insert on public.pedidos
for each row execute function public.numerar_pedido();

-- Venda que já entrou num fechamento não muda mais.
create or replace function public.travar_fechados() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null or current_setting('app.fechando', true) = '1' then
    return coalesce(new, old);
  end if;
  if tg_op = 'DELETE' then
    if old.caixa_dia is not null then raise exception 'Pedido já fechado no caixa.'; end if;
    return old;
  end if;
  if new.caixa_dia is distinct from old.caixa_dia or (old.caixa_dia is not null and
     (new.itens, new.total, new.taxa, new.pagamento, new.pago_em)
     is distinct from (old.itens, old.total, old.taxa, old.pagamento, old.pago_em)) then
    raise exception 'Pedido já fechado no caixa.';
  end if;
  return new;
end $$;
drop trigger if exists pedidos_2_fechados on public.pedidos;
create trigger pedidos_2_fechados before update or delete on public.pedidos
for each row execute function public.travar_fechados();

-- Fecha o caixa de uma vez: guarda as vendas, soma no dia e zera o estoque.
create or replace function public.fechar_caixa(p_contado numeric default null) returns void
language plpgsql security definer set search_path = '' as $$
declare d date := (now() at time zone 'America/Fortaleza')::date;
begin
  if not exists (select 1 from public.equipe where user_id = auth.uid() and dono) then raise exception 'Sem permissão.'; end if;
  perform pg_advisory_xact_lock(4201);
  perform set_config('app.fechando', '1', true);
  update public.pedidos set caixa_dia = d where pagamento is not null and caixa_dia is null;
  perform set_config('app.fechando', '', true);

  insert into public.fechamentos (dia, total, dinheiro, pix, cartao, taxas, quantidade_pedidos, itens, dinheiro_contado, fechado_em)
  select d, coalesce(sum(total), 0),
    coalesce(sum(total) filter (where pagamento = 'Dinheiro'), 0),
    coalesce(sum(total) filter (where pagamento = 'Pix'), 0),
    coalesce(sum(total) filter (where pagamento = 'Cartão'), 0),
    coalesce(sum(taxa), 0), count(*),
    (select coalesce(jsonb_agg(jsonb_build_object('name', name, 'qty', qty) order by qty desc), '[]'::jsonb)
     from (select i->>'name' as name, sum((i->>'qty')::numeric) as qty
           from public.pedidos p, jsonb_array_elements(p.itens) i where p.caixa_dia = d group by 1) t),
    p_contado, now()
  from public.pedidos where caixa_dia = d
  on conflict (dia) do update set total = excluded.total, dinheiro = excluded.dinheiro, pix = excluded.pix,
    cartao = excluded.cartao, taxas = excluded.taxas, quantidade_pedidos = excluded.quantidade_pedidos,
    itens = excluded.itens, fechado_em = excluded.fechado_em,
    dinheiro_contado = coalesce(excluded.dinheiro_contado, public.fechamentos.dinheiro_contado);
  perform public.fechar_estoque(d);
end $$;
revoke execute on function public.fechar_caixa(numeric) from public, anon;
grant execute on function public.fechar_caixa(numeric) to authenticated;
commit;
