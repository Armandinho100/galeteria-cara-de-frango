import { useEffect, useState } from 'react';
import { Banknote, QrCode, CreditCard, ChevronLeft, ChevronRight, CalendarDays, Inbox } from 'lucide-react';
import { supabase, COLUMNS, toOrder, Order, dateKey, range, money } from './db';
import Valor from './Valor';
import Compartilhar from './Compartilhar';
import './historico.css';

const FORMAS = [['Dinheiro', 'dinheiro', Banknote], ['Pix', 'pix', QrCode], ['Cartão', 'cartao', CreditCard]] as const;
const ITENS = ['Galeto', 'Peixe', 'Farofa'];
const num = (v: number) => Number(v).toLocaleString('pt-BR');
const hour = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

export default function Historico({ version }: { version: number }) {
  const [date, setDate] = useState(dateKey());
  const [orders, setOrders] = useState<Order[]>([]);
  const [closing, setClosing] = useState<any>(null);
  const [status, setStatus] = useState('Carregando...');

  useEffect(() => { setOrders([]); setClosing(null); setStatus('Carregando...'); }, [date]);
  useEffect(() => {
    let active = true;
    const [a, b] = range(date);
    Promise.all([
      supabase.from('pedidos').select(COLUMNS).gte('criado_em', a).lt('criado_em', b).order('criado_em'),
      supabase.from('fechamentos').select('*').eq('dia', date).maybeSingle()
    ]).then(([p, f]) => {
      if (!active) return;
      if (p.error || f.error) return setStatus('Não foi possível carregar. Confira a internet.');
      setOrders(p.data.map(toOrder)); setClosing(f.data); setStatus('');
    });
    return () => { active = false; };
  }, [date, version]);

  const move = (days: number) => { const d = new Date(date + 'T12:00:00'); d.setDate(d.getDate() + days); setDate(dateKey(d)); };
  const day = new Date(date + 'T12:00:00');
  const estoque = closing?.estoque as Record<string, { assado: number; sobra: number } | null> | null;

  return <section className="hist">
    <div className="h-data">
      <button aria-label="Dia anterior" onClick={() => move(-1)}><ChevronLeft /></button>
      <label>
        <span>{day.toLocaleDateString('pt-BR', { weekday: 'long' })}</span>
        <b>{day.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}</b>
        <small><CalendarDays size={13} /> tocar para escolher</small>
        <input type="date" aria-label="Escolher data" value={date} max={dateKey()} onChange={e => e.target.value && setDate(e.target.value)} />
      </label>
      <button aria-label="Próximo dia" disabled={date >= dateKey()} onClick={() => move(1)}><ChevronRight /></button>
    </div>

    {status ? <p className="h-aviso">{status}</p> : <>
      <p className={orders.length ? 'h-selo' : 'h-selo vazio'}>{orders.length ? `${orders.length} pedido${orders.length > 1 ? 's' : ''} neste dia` : 'Nenhum pedido neste dia'}</p>

      {closing && <div className="h-card">
        <div className="h-total"><span>Dia fechado</span><b><Valor v={Number(closing.total)} /></b></div>
        {FORMAS.map(([nome, campo, Icon]) => <div className="h-linha" key={campo}><span><Icon size={17} />{nome}</span><b>{money(Number(closing[campo]))}</b></div>)}
        {closing.dinheiro_contado !== null && <div className="h-linha"><span>Contado na gaveta</span><b>{money(Number(closing.dinheiro_contado))}</b></div>}
      </div>}

      {estoque && ITENS.some(k => estoque[k]) && <div className="h-card">
        <div className="h-estoque titulo"><span>Estoque</span><span>Tinha</span><span>Sobrou</span></div>
        {ITENS.map(k => estoque[k] && <div className="h-estoque" key={k}><span>{k}</span><b>{num(estoque[k]!.assado)}</b><b className={estoque[k]!.sobra > 0 ? 'sobra' : ''}>{num(estoque[k]!.sobra)}</b></div>)}
      </div>}

      {closing && <Compartilhar titulo={`Fechamento de ${date.split('-').reverse().join('/')}`} r={{ total: Number(closing.total), dinheiro: Number(closing.dinheiro), pix: Number(closing.pix), cartao: Number(closing.cartao), taxas: Number(closing.taxas), pedidos: closing.quantidade_pedidos, itens: closing.itens }} />}

      {!orders.length && <div className="h-nada"><Inbox size={40} /></div>}
      {!!orders.length && <h2>Pedidos</h2>}
      {orders.map(o => <article className="h-pedido" key={o.id}>
        <header><i>#{o.number}</i><div><b>{o.customer}</b><small>{o.type} · {hour(o.createdAt)}</small></div><strong>{money(o.total)}</strong></header>
        <ul>{o.items.map(i => <li key={i.name}><span>{i.qty}×</span>{i.name}</li>)}</ul>
        <footer><span className={o.payment ? 'chip' : 'chip falta'}>{o.payment ?? 'A receber'}</span><span className="chip">{o.status}</span>
          {(o.seller || o.cashier) && <small>{o.seller && `Venda: ${o.seller}`}{o.cashier && ` · Recebeu: ${o.cashier}`}</small>}</footer>
      </article>)}
    </>}
  </section>;
}
