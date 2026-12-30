import { useState } from 'react';
import { Banknote, QrCode, CreditCard, Undo2, PiggyBank, Lock } from 'lucide-react';
import { Order, money } from './db';
import Valor from './Valor';
import Compartilhar from './Compartilhar';

const METHODS = [['Dinheiro', Banknote], ['Pix', QrCode], ['Cartão', CreditCard]] as const;
const hour = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const sum = (list: Order[]) => list.reduce((s, o) => s + o.total, 0);

type Props = { paid: Order[]; pending: boolean; closing: any; today: string; counted: string; setCounted: (v: string) => void; busy: boolean; closeDay: () => void; undo: (o: Order) => void };

export default function Caixa({ paid, pending, closing, today, counted, setCounted, busy, closeDay, undo }: Props) {
  const [filter, setFilter] = useState('Todos');
  const [confirm, setConfirm] = useState(false);
  const of = (m: string) => paid.filter(o => o.payment === m);
  const list = (filter === 'Todos' ? [...paid] : of(filter)).sort((a, b) => b.paidAt!.localeCompare(a.paidAt!));

  return <div className="caixa">
    <div className="cx-total"><span>Total de hoje</span><strong><Valor v={sum(paid)} /></strong><small>{paid.length} pedido(s) pago(s)</small></div>

    <div className="cx-formas">{METHODS.map(([m, Icon]) =>
      <button key={m} className={filter === m ? 'cx-forma on' : 'cx-forma'} aria-pressed={filter === m} onClick={() => setFilter(filter === m ? 'Todos' : m)}>
        <Icon size={22} /><span>{m}</span><b><Valor v={sum(of(m))} /></b><small>{of(m).length} pedido(s)</small>
      </button>)}</div>

    <h2>{filter === 'Todos' ? 'Recebimentos' : `Recebimentos em ${filter}`}</h2>
    {!list.length && <div className="empty-state cofre" role="img" aria-label="Sem recebimentos"><span><PiggyBank size={46} /></span></div>}
    <div className="cx-lista">{list.map(o => <article className="cx-item" key={o.id}>
      <header><i>#{o.number}</i><b>{o.customer}</b><strong>{money(o.total)}</strong></header>
      <p><span>{hour(o.paidAt!)}</span><span className="cx-tag">{o.payment}</span><span>{o.type}</span></p>
      <footer><small>{o.seller && `Venda: ${o.seller}`}{o.cashier && ` · Recebeu: ${o.cashier}`}</small><button onClick={() => undo(o)}><Undo2 size={15} />Desfazer</button></footer>
    </article>)}</div>

    <section className="panel close-box">
      <h2><Lock size={18} /> Fechar o dia</h2>
      {closing && <p className="closed-note">Fechado às {hour(closing.fechado_em)} com {money(Number(closing.total))}.{Number(closing.total) !== sum(paid) && ' Houve mudanças depois: atualize o fechamento.'}
      {closing.estoque && <><br />{Object.entries(closing.estoque as Record<string, { assado: number; sobra: number } | null>).map(([k, v]) => v && `${k}: tinha ${v.assado.toLocaleString('pt-BR')}, sobrou ${v.sobra.toLocaleString('pt-BR')}`).filter(Boolean).join(' · ')}</>}</p>}
      {closing && <Compartilhar titulo={`Fechamento de ${today}`} r={{ total: Number(closing.total), dinheiro: Number(closing.dinheiro), pix: Number(closing.pix), cartao: Number(closing.cartao), taxas: Number(closing.taxas), pedidos: closing.quantidade_pedidos, itens: closing.itens }} />}
      {pending && <p className="demo-note">Ainda há pedidos sem receber.</p>}
      <label>Dinheiro contado na gaveta (opcional)<input inputMode="decimal" value={counted} onChange={e => setCounted(e.target.value)} placeholder="0,00" /></label>
      <button className="primary-btn wide" disabled={busy} onClick={() => { if (!paid.length && !confirm) return setConfirm(true); setConfirm(false); closeDay(); }}>{confirm ? 'Sem vendas hoje. Fechar mesmo assim?' : closing ? 'Atualizar fechamento' : 'Fechar o dia'}</button>
    </section>
  </div>;
}
