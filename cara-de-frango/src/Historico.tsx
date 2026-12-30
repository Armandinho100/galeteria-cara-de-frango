import { useEffect, useState } from 'react';
import { supabase, COLUMNS, toOrder, Order, dateKey, range, money } from './db';
import Valor from './Valor';
import Compartilhar from './Compartilhar';

export default function Historico({ version }: { version: number }) {
  const [date, setDate] = useState(dateKey());
  const [orders, setOrders] = useState<Order[]>([]);
  const [closing, setClosing] = useState<any>(null);
  const [status, setStatus] = useState('Carregando...');

  useEffect(() => {
    if (!date) return;
    let active = true;
    const [a, b] = range(date);
    setStatus('Carregando...'); setOrders([]); setClosing(null);
    Promise.all([
      supabase.from('pedidos').select(COLUMNS).gte('criado_em', a).lt('criado_em', b).order('numero'),
      supabase.from('fechamentos').select('*').eq('dia', date).maybeSingle()
    ]).then(([p, f]) => {
      if (!active) return;
      if (p.error || f.error) return setStatus('Não foi possível carregar. Confira a internet.');
      setOrders(p.data.map(toOrder)); setClosing(f.data); setStatus('');
    });
    return () => { active = false; };
  }, [date, version]);

  return <section className="panel">
    <div className="section-heading"><h2>Pedidos por dia</h2><input type="date" className="date-input" value={date} max={dateKey()} onChange={e => setDate(e.target.value)} /></div>
    {closing && <p className="closed-note">
      Dia fechado: <b><Valor v={Number(closing.total)} /></b> · Dinheiro {money(Number(closing.dinheiro))} · Pix {money(Number(closing.pix))} · Cartão {money(Number(closing.cartao))}
      {closing.estoque && <><br />{Object.entries(closing.estoque as Record<string, { assado: number; sobra: number } | null>).map(([k, v]) => v && `${k}: tinha ${v.assado.toLocaleString('pt-BR')}, sobrou ${v.sobra.toLocaleString('pt-BR')}`).filter(Boolean).join(' · ')}</>}
      {closing.dinheiro_contado !== null && ` · Contado na gaveta ${money(Number(closing.dinheiro_contado))}`}
    </p>}
    {closing && <Compartilhar titulo={`Fechamento de ${date.split('-').reverse().join('/')}`} r={{ total: Number(closing.total), dinheiro: Number(closing.dinheiro), pix: Number(closing.pix), cartao: Number(closing.cartao), taxas: Number(closing.taxas), pedidos: closing.quantidade_pedidos, itens: closing.itens }} />}
    {status && <p className="hint">{status}</p>}
    {!status && !orders.length && <p className="hint">Nenhum pedido neste dia.</p>}
    {orders.map(o => <div className="report-line" key={o.id}>
      <span>#{o.number} · {o.customer} · {o.type}</span><b><Valor v={o.total} /></b>
      <small>{o.items.map(i => `${i.qty}× ${i.name}`).join(', ')} · {o.status} · {o.payment ?? 'A receber'}{o.seller && ` · Venda: ${o.seller}`}{o.cashier && ` · Recebeu: ${o.cashier}`}</small>
    </div>)}
  </section>;
}
