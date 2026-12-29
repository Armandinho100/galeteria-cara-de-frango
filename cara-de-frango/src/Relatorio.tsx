import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { supabase, COLUMNS, toOrder, Order, fetchAll } from './db';
import Valor from './Valor';
import Compartilhar from './Compartilhar';

function periodo(mode: 'Semana' | 'Mês', back: number) {
  const a = new Date(); a.setHours(0, 0, 0, 0);
  if (mode === 'Semana') a.setDate(a.getDate() - ((a.getDay() + 6) % 7) - back * 7);
  else a.setMonth(a.getMonth() - back, 1);
  const b = new Date(a);
  if (mode === 'Semana') b.setDate(b.getDate() + 7); else b.setMonth(b.getMonth() + 1);
  return [a, b];
}

export default function Relatorio({ version }: { version: number }) {
  const [mode, setMode] = useState<'Semana' | 'Mês'>('Semana');
  const [back, setBack] = useState(0);
  const [orders, setOrders] = useState<Order[]>([]);
  const [status, setStatus] = useState('Carregando...');
  const [a, b] = periodo(mode, back);
  const titulo = `${a.toLocaleDateString('pt-BR')} a ${new Date(b.getTime() - 1).toLocaleDateString('pt-BR')}`;

  useEffect(() => {
    let active = true;
    const [from, to] = periodo(mode, back);
    setStatus('Carregando...'); setOrders([]);
    fetchAll(() => supabase.from('pedidos').select(COLUMNS).gte('pago_em', from.toISOString()).lt('pago_em', to.toISOString()).order('numero'))
      .then(rows => { if (active) { setOrders(rows.map(toOrder)); setStatus(''); } })
      .catch(() => { if (active) setStatus('Não foi possível carregar. Confira a internet.'); });
    return () => { active = false; };
  }, [mode, back, version]);

  const sum = (list: Order[]) => list.reduce((s, o) => s + o.total, 0);
  const by = (p: string) => sum(orders.filter(o => o.payment === p));
  const count: Record<string, number> = {};
  orders.forEach(o => o.items.forEach(i => { count[i.name] = (count[i.name] || 0) + i.qty; }));
  const itens = Object.entries(count).map(([name, qty]) => ({ name, qty })).sort((x, y) => y.qty - x.qty);
  const r = { total: sum(orders), dinheiro: by('Dinheiro'), pix: by('Pix'), cartao: by('Cartão'), taxas: orders.reduce((s, o) => s + o.fee, 0), pedidos: orders.length, itens };

  return <section className="panel caixa-extra">
    <div className="segmented">{(['Semana', 'Mês'] as const).map(m => <button key={m} className={mode === m ? 'on' : ''} onClick={() => { setMode(m); setBack(0); }}>{m}</button>)}</div>
    <div className="periodo">
      <button className="icon-btn" aria-label="Período anterior" onClick={() => setBack(back + 1)}><ChevronLeft /></button>
      <b>{titulo}</b>
      <button className="icon-btn" aria-label="Próximo período" disabled={!back} onClick={() => setBack(back - 1)}><ChevronRight /></button>
    </div>
    {status ? <p>{status}</p> : <>
      <p className="pay-total"><Valor v={r.total} /></p>
      <p>{r.pedidos} pedido(s) pago(s) · Dinheiro <Valor v={r.dinheiro} /> · Pix <Valor v={r.pix} /> · Cartão <Valor v={r.cartao} /></p>
      <h2>Vendas por pessoa</h2>
      {[...new Set(orders.map(o => o.seller))].map(n => <div className="report-line" key={n}><span>{n || 'Sem registro'} · {orders.filter(o => o.seller === n).length} pedido(s)</span><b><Valor v={sum(orders.filter(o => o.seller === n))} /></b></div>)}
      <h2>Mais vendidos</h2>
      {!itens.length && <p>Nada vendido neste período.</p>}
      {itens.map(i => <div className="ranking" key={i.name}><span>{i.name}</span><b>{i.qty}</b><i style={{ width: `${(i.qty / itens[0].qty) * 100}%` }} /></div>)}
      <Compartilhar titulo={`${mode}: ${titulo}`} r={r} />
    </>}
  </section>;
}
