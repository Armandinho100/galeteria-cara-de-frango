import { useEffect, useRef, useState } from 'react';
import { beep, imprimirComanda, avisarPronto } from './extras';
import {
  ClipboardList, Wallet, Bike, Plus, Search, Clock3, X, AlertTriangle, Pencil, Trash2, ShoppingBag, LogOut, PiggyBank, BarChart3, Settings
} from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import { supabase, COLUMNS, toOrder, Order, dateKey, range, money } from './db';
import Login from './Login';
import Historico from './Historico';
import Valor from './Valor';
import { IconePedidos, IconeCaixa, IconeHistorico, IconeRelatorio, IconeAjustes } from './Icones';
import Relatorio from './Relatorio';
import Ajustes, { Produto } from './Ajustes';
import Compartilhar from './Compartilhar';

type Page = 'Pedidos' | 'Caixa' | 'Histórico' | 'Relatório' | 'Ajustes';
type OrderStatus = 'Preparando' | 'Pronto' | 'Entregue';
const PAYMENTS = ['Dinheiro', 'Pix', 'Cartão'] as const;
type Payment = (typeof PAYMENTS)[number];
type Product = { name: string; price: number };
const FEE_KEY = 'cara-de-frango-taxa';
const STOCK_TYPES = ['Galeto', 'Peixe'] as const;
type StockType = (typeof STOCK_TYPES)[number];
type Stock = Partial<Record<StockType, number>>;
// Uma banda conta como meio galeto ou meio peixe.
const units = (items: { name: string; qty: number }[], kind: StockType) =>
  items.reduce((s, i) => s + (i.name.startsWith(kind) ? i.qty * (i.name.endsWith('banda') ? 0.5 : 1) : 0), 0);
const toNumber = (text: string) => Math.max(0, Number(text.replace(',', '.')) || 0);
const amount = (v: number) => v.toLocaleString('pt-BR');
function loadFee() {
  try { return localStorage.getItem(FEE_KEY) ?? ''; } catch { return ''; }
}
const day = (iso: string) => new Date(iso).toLocaleDateString('pt-BR');
const hour = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
// O cardápio vem do banco (aba Ajustes). Esta lista só vale se ele não carregar.
const products: Product[] = [
  { name: 'Galeto inteiro', price: 45 }, { name: 'Galeto banda', price: 25 },
  { name: 'Peixe inteiro', price: 45 }, { name: 'Peixe banda', price: 25 },
  { name: 'Toscana', price: 2 }, { name: 'Farofa', price: 4 }
];
const nav: { name: Page; icon: React.ElementType }[] = [
  { name: 'Pedidos', icon: IconePedidos }, { name: 'Caixa', icon: IconeCaixa }, { name: 'Histórico', icon: IconeHistorico }, { name: 'Relatório', icon: IconeRelatorio }, { name: 'Ajustes', icon: IconeAjustes }
];
export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  if (session === undefined) return null;
  return session ? <Panel /> : <Login />;
}

function Panel() {
  const [page, setPage] = useState<Page>('Pedidos');
  const [orders, setOrders] = useState<Order[]>([]);
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [customer, setCustomer] = useState('');
  const [type, setType] = useState('Retirada');
  const [note, setNote] = useState('');
  const [phone, setPhone] = useState('');
  const [owner, setOwner] = useState(false);
  const [admin, setAdmin] = useState(false);
  const known = useRef<Set<string> | null>(null);
  // Um id por formulário: tocar ou tentar de novo regrava o mesmo pedido, sem duplicar.
  const draft = useRef('');
  const saving = useRef(false);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [search, setSearch] = useState('');
  const [saveError, setSaveError] = useState('');
  const [version, setVersion] = useState(0);
  const [menu, setMenu] = useState<Produto[]>(products.map(p => ({ nome: p.name, preco: p.price, ativo: true })));
  const [closing, setClosing] = useState<any>(null);
  const [counted, setCounted] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);
  const check = (ok: boolean) => { if (ok) setDone(Date.now()); return ok; };
  const [tick, setTick] = useState(0);
  const [fee, setFee] = useState(loadFee);
  const [stock, setStock] = useState<Stock>({});
  const [stockForm, setStockForm] = useState<Record<StockType, string> | null>(null);
  const [paying, setPaying] = useState<string | null>(null);
  const [method, setMethod] = useState<Payment>('Dinheiro');
  const [received, setReceived] = useState('');
  useEffect(() => { try { localStorage.setItem(FEE_KEY, fee); } catch { /* a taxa é só uma conveniência */ } }, [fee]);
  const [toast, setToast] = useState<{ text: string; key: number } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);
  const notify = (text: string) => { setToast({ text, key: Date.now() }); navigator.vibrate?.(35); };

  // Redesenha a cada minuto para o caixa zerar na virada do dia.
  // O tick também recarrega os dados, caso o tempo real caia.
  useEffect(() => { const t = setInterval(() => setTick(n => n + 1), 60_000); return () => clearInterval(t); }, []);

  const reload = () => setVersion(v => v + 1);
  useEffect(() => {
    const channel = supabase.channel('loja-' + Date.now()).on('postgres_changes', { event: '*', schema: 'public' }, reload).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);
  useEffect(() => {
    let active = true;
    const key = dateKey(), [start] = range(key);
    Promise.all([
      supabase.from('equipe').select('*').maybeSingle(),
      supabase.from('pedidos').select(COLUMNS).or(`pagamento.is.null,status.neq.Entregue,criado_em.gte.${start},pago_em.gte.${start}`).order('numero'),
      supabase.from('assados').select('*').eq('dia', key).maybeSingle(),
      supabase.from('fechamentos').select('*').eq('dia', key).maybeSingle()
    ]).then(([e, p, a, f]) => {
      if (!active) return;
      if (e.error || p.error || a.error || f.error) return setSaveError('Sem conexão com o banco. Confira a internet.');
      setSaveError(e.data ? '' : 'Este login não está liberado para a loja.');
      setOwner(!!e.data?.dono); setAdmin(!!e.data?.admin);
      // Toca quando aparece um pedido feito em outro aparelho.
      if (known.current && p.data.some(o => !known.current!.has(o.id) && o.status === 'Preparando')) { beep(); navigator.vibrate?.(200); }
      known.current = new Set([...(known.current ?? []), ...p.data.map(o => o.id as string)]);
      setOrders(p.data.map(toOrder));
      setStock({ Galeto: a.data?.galeto == null ? undefined : Number(a.data.galeto), Peixe: a.data?.peixe == null ? undefined : Number(a.data.peixe) });
      setClosing(f.data);
    });
    return () => { active = false; };
  }, [version, tick]);
  useEffect(() => {
    supabase.from('produtos').select('nome,preco,ativo').order('criado_em').order('nome').then(({ data }) => {
      if (data?.length) setMenu(data.map(p => ({ nome: p.nome, preco: Number(p.preco), ativo: p.ativo })));
    });
  }, [version, tick]);
  // Grava no banco e avisa se falhar.
  const run = async (action: PromiseLike<{ error: unknown }>, message: string) => {
    setBusy(true);
    const { error } = await action;
    setBusy(false);
    notify(error ? 'Não salvou! Confira a internet e tente de novo.' : message);
    reload();
    return !error;
  };

  const today = day(new Date().toISOString());
  const open = orders.filter(o => !o.payment || o.status !== 'Entregue');
  const paidToday = orders.filter(o => o.paidAt && day(o.paidAt) === today);
  const sum = (list: Order[]) => list.reduce((s, o) => s + o.total, 0);
  // Ao editar, o pedido mantém os preços antigos e os itens que foram ocultados depois.
  const previous = orders.find(o => o.id === editing)?.items ?? [];
  const available = [
    ...menu.filter(p => p.ativo || previous.some(i => i.name === p.nome)).map(p => ({ name: p.nome, price: previous.find(i => i.name === p.nome)?.price ?? p.preco })),
    ...previous.filter(i => !menu.some(p => p.nome === i.name)).map(i => ({ name: i.name, price: i.price }))
  ];
  const cartItems = available.filter(p => (cart[p.name] || 0) > 0).map(p => ({ ...p, qty: cart[p.name] }));
  const deliveryFee = type === 'Entrega' ? toNumber(fee) : 0;
  const cartTotal = cartItems.reduce((s, p) => s + p.qty * p.price, 0) + deliveryFee;
  const todayOrders = orders.filter(o => day(o.createdAt) === today);
  const baked = (kind: StockType) => stock[kind];
  // Ao editar, o pedido em edição já está contado, então sai da conta antes de somar o carrinho.
  const left = (kind: StockType, list = todayOrders) => {
    const total = baked(kind);
    return total === undefined ? undefined : total - list.reduce((s, o) => s + units(o.items, kind), 0);
  };
  const short = STOCK_TYPES.filter(k => {
    const rest = left(k, todayOrders.filter(o => o.id !== editing));
    return rest !== undefined && units(cartItems, k) > 0 && units(cartItems, k) > rest;
  });
  const menuNav = nav.filter(n => owner || n.name === 'Pedidos');
  const filtered = open.filter(o => (o.customer + ' ' + o.number + ' ' + o.type).toLowerCase().includes(search.toLowerCase()));
  const update = (id: string, data: Record<string, unknown>, message: string) => run(supabase.from('pedidos').update(data).eq('id', id), message);

  const advance = (id: string, status: OrderStatus) => update(id, { status }, status === 'Pronto' ? 'Pedido pronto!' : 'Pedido entregue').then(check);
  const openPay = (id: string) => { setPaying(id); setMethod('Dinheiro'); setReceived(''); };
  const payingOrder = orders.find(o => o.id === paying);
  const given = toNumber(received);
  const change = payingOrder ? Math.round((given - payingOrder.total) * 100) / 100 : 0;
  const missing = method === 'Dinheiro' && given > 0 && change < 0;
  const confirmPayment = () => {
    if (!payingOrder || missing) return;
    update(payingOrder.id, { pagamento: method, pago_em: new Date().toISOString(), status: payingOrder.status === 'Pronto' ? 'Entregue' : payingOrder.status },
      method === 'Dinheiro' && change > 0 ? `Troco: ${money(change)}` : `#${payingOrder.number} recebido no ${method}`).then(ok => { if (check(ok)) setPaying(null); });
  };
  const undoPayment = (o: Order) => update(o.id, { pagamento: null, pago_em: null, status: o.status === 'Entregue' ? 'Pronto' : o.status }, 'Recebimento desfeito');
  const saveStock = async () => {
    if (!stockForm) return;
    const value = (k: StockType) => stockForm[k].trim() ? toNumber(stockForm[k]) : null;
    if (await run(supabase.from('assados').upsert({ dia: dateKey(), galeto: value('Galeto'), peixe: value('Peixe') }), 'Estoque atualizado')) setStockForm(null);
  };
  const closeDay = () => {
    const by = (f: Payment) => sum(paidToday.filter(o => o.payment === f));
    const items: Record<string, number> = {};
    paidToday.forEach(o => o.items.forEach(i => { items[i.name] = (items[i.name] || 0) + i.qty; }));
    run(supabase.from('fechamentos').upsert({
      dia: dateKey(), total: sum(paidToday), dinheiro: by('Dinheiro'), pix: by('Pix'), cartao: by('Cartão'),
      taxas: paidToday.reduce((s, o) => s + o.fee, 0), quantidade_pedidos: paidToday.length,
      itens: Object.entries(items).map(([name, qty]) => ({ name, qty })),
      dinheiro_contado: counted.trim() ? toNumber(counted) : null, fechado_em: new Date().toISOString()
    }), 'Dia fechado!');
  };
  const openStock = () => setStockForm({ Galeto: String(baked('Galeto') ?? ''), Peixe: String(baked('Peixe') ?? '') });

  const openNew = () => { draft.current = crypto.randomUUID(); setEditing(null); setCustomer(''); setType('Retirada'); setNote(''); setPhone(''); setCart({}); setFee(loadFee()); setModal(true); };
  const openEdit = (order: Order) => {
    setEditing(order.id); setCustomer(order.customer); setType(order.type); setNote(order.note); setPhone(order.phone); setFee(order.fee ? String(order.fee) : loadFee());
    setCart(Object.fromEntries(order.items.map(item => [item.name, item.qty]))); setModal(true);
  };
  const saveOrder = async () => {
    if (!cartItems.length || saving.current) return;
    saving.current = true;
    const data = { cliente: customer.trim() || 'Cliente balcão', modalidade: type, observacao: note.trim(), telefone: phone.trim(), taxa: deliveryFee, itens: cartItems.map(p => ({ name: p.name, qty: p.qty, price: p.price })), total: cartTotal };
    const ok = editing !== null ? await update(editing, data, 'Pedido atualizado') : (known.current?.add(draft.current), await run(supabase.from('pedidos').upsert({ ...data, id: draft.current }), 'Pedido registrado!'));
    saving.current = false;
    if (check(ok)) { setModal(false); setEditing(null); setPage('Pedidos'); }
  };
  const confirmDelete = () => { if (deleting !== null) run(supabase.from('pedidos').delete().eq('id', deleting), 'Pedido excluído'); setDeleting(null); };

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><img src="/logo-cara-de-frango.webp" alt="Logo Cara de Frango" /><div><strong>Cara de Frango</strong><small>GESTÃO DA LOJA</small></div></div>
      <nav>{menuNav.map(n => <NavButton key={n.name} item={n} active={page === n.name} count={n.name === 'Pedidos' ? open.length : undefined} onClick={() => setPage(n.name)} />)}</nav>
    </aside>

    <main className="main-area">
      <header className="topbar">
        <div className="mobile-brand"><img src="/logo-cara-de-frango.webp" alt="" /> <span>Cara de Frango</span></div>
        <div className="breadcrumb">Operação <span>/</span> <b>{page}</b></div>
        <div className="top-actions"><span className="today">{new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</span><button className="logout" onClick={() => supabase.auth.signOut()}><LogOut size={16} />Sair</button></div>
      </header>

      <div className="content-area">
        <div className="page-heading">
          <div><h1>{page}</h1>{page === 'Pedidos' && <p>Pedidos em aberto.</p>}</div>
        </div>

        {saveError && <p className="demo-note">{saveError}</p>}

        {page === 'Pedidos' && <button className="stock-strip" onClick={openStock}>{STOCK_TYPES.map(k => { const rest = left(k); return <span key={k} className={rest !== undefined && rest <= 3 ? 'low' : ''}><b>{rest === undefined ? '—' : amount(Math.abs(rest))}</b>{rest !== undefined && rest < 0 ? `${k} faltando` : `${k} restante`}</span>; })}<Pencil size={16} aria-label="Ajustar quantidade assada" /></button>}

        {page === 'Pedidos' && <section className="panel orders-panel"><div className="section-heading orders-heading"><div className="search-box"><Search size={17} /><input placeholder="Buscar pedido ou cliente" value={search} onChange={e => setSearch(e.target.value)} /></div></div><OrderList orders={filtered} onAdvance={advance} onPay={openPay} onUndo={undoPayment} onEdit={openEdit} onDelete={setDeleting} /></section>}

        {owner && page === 'Caixa' && <><div className="summary-grid"><SummaryCard icon={<Wallet />} label="Total de hoje" value={<Valor v={sum(paidToday)} />} helper={paidToday.length + ' pedido(s)'} tone="green" />{PAYMENTS.map(f => <SummaryCard key={f} icon={<Wallet />} label={f} value={<Valor v={sum(paidToday.filter(o => o.payment === f))} />} helper="Recebido hoje" tone="dark" />)}</div><section className="panel"><div className="section-heading"><div><h2>Recebimentos</h2></div></div>{!paidToday.length && <div className="empty-state cofre" role="img" aria-label="Sem recebimentos"><span><PiggyBank size={46} /></span></div>}{paidToday.map(o => <div className="report-line" key={o.id}><span>#{o.number} · {o.customer} · {hour(o.paidAt!)} · {o.payment}{o.seller && ` · Venda: ${o.seller}`}{o.cashier && ` · Recebeu: ${o.cashier}`}</span><b><Valor v={o.total} /></b><button className="text-link" onClick={() => undoPayment(o)}>Desfazer</button></div>)}</section><section className="panel close-box"><h2>Fechar o dia</h2>{closing && <p className="closed-note">Fechado às {hour(closing.fechado_em)} com {money(Number(closing.total))}.{Number(closing.total) !== sum(paidToday) && ' Houve mudanças depois: atualize o fechamento.'}</p>}{closing && <Compartilhar titulo={`Fechamento de ${today}`} r={{ total: Number(closing.total), dinheiro: Number(closing.dinheiro), pix: Number(closing.pix), cartao: Number(closing.cartao), taxas: Number(closing.taxas), pedidos: closing.quantidade_pedidos, itens: closing.itens }} />}{open.some(o => !o.payment) && <p className="demo-note">Ainda há pedidos sem receber.</p>}<label>Dinheiro contado na gaveta (opcional)<input inputMode="decimal" value={counted} onChange={e => setCounted(e.target.value)} placeholder="0,00" /></label><button className="primary-btn wide" disabled={busy || !paidToday.length} onClick={closeDay}>{closing ? 'Atualizar fechamento' : 'Fechar o dia'}</button></section></>}

        {owner && page === 'Histórico' && <Historico version={version} />}
        {owner && page === 'Relatório' && <Relatorio version={version} />}
        {owner && page === 'Ajustes' && <Ajustes produtos={menu} reload={reload} admin={admin} />}
      </div>
    </main>

    {!modal && deleting === null && paying === null && !stockForm && <button className={open.length ? 'fab' : 'fab pulse'} onClick={openNew} aria-label="Novo pedido"><Plus size={26} /></button>}
    {done > 0 && <div className="certo" key={done} aria-hidden="true"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="23" pathLength="1" /><path d="M15 27l7.5 7.5L38 19" pathLength="1" /></svg></div>}
    {toast && <div className="toast" role="status" key={toast.key}>✓ {toast.text}</div>}

    <nav className="mobile-nav">
      {menuNav.map(n => <button key={n.name} className={page === n.name ? 'mobile-nav-item active' : 'mobile-nav-item'} onClick={() => setPage(n.name)}><n.icon size={24} /><span>{n.name}</span>{n.name === 'Pedidos' && open.length > 0 && <i>{open.length}</i>}</button>)}
    </nav>

    {modal && <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) setModal(false); }}><div className="modal"><div className="modal-head"><div><div className="eyebrow">OPERAÇÃO</div><h2>{editing !== null ? `Editar pedido #${orders.find(o => o.id === editing)?.number}` : 'Novo pedido'}</h2></div><button className="icon-btn" onClick={() => setModal(false)} aria-label="Fechar"><X /></button></div><label>Nome do cliente<input value={customer} onChange={e => setCustomer(e.target.value)} placeholder="Ex.: Maria, mesa 2..." /></label><div className="segmented" role="group" aria-label="Modalidade">{['Retirada', 'Entrega', 'Consumo local'].map(t => <button key={t} type="button" aria-pressed={type === t} onClick={() => setType(t)}>{t}</button>)}</div><label>WhatsApp do cliente (opcional)<input type="tel" inputMode="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="(98) 90000-0000" /></label><label>Endereço ou observações<input value={note} onChange={e => setNote(e.target.value)} placeholder="Opcional" /></label><div className="modal-label">Itens do pedido</div><div className="product-picker">{available.map(p => <div className="pick-row" key={p.name}><div><b>{p.name}</b><small>{money(p.price)}</small></div><div className="qty"><button onClick={() => setCart(c => ({ ...c, [p.name]: Math.max(0, (c[p.name] || 0) - 1) }))}>−</button><b key={cart[p.name] || 0} className="pop">{cart[p.name] || 0}</b><button onClick={() => setCart(c => ({ ...c, [p.name]: (c[p.name] || 0) + 1 }))}>+</button></div></div>)}</div>{type === 'Entrega' && <label className="fee">Taxa de entrega (R$)<input inputMode="decimal" value={fee} onChange={e => setFee(e.target.value)} placeholder="0,00" /></label>}{short.length > 0 && <p className="demo-note">Atenção: não há {short.join(' nem ').toLowerCase()} suficiente. Confira o estoque.</p>}<div className="modal-foot"><div><small>Total do pedido</small><strong><Valor v={cartTotal} /></strong></div><button className="primary-btn" disabled={busy || !cartItems.length} onClick={saveOrder}>{editing !== null ? 'Salvar alterações' : 'Registrar pedido'}</button></div><p className="notice"><AlertTriangle size={14} /> Os pedidos são salvos online. É preciso ter internet.</p></div></div>}

    {payingOrder && <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) setPaying(null); }}><div className="modal"><div className="modal-head"><h2>Receber #{payingOrder.number}</h2><button className="icon-btn" onClick={() => setPaying(null)} aria-label="Fechar"><X /></button></div><p className="pay-total"><Valor v={payingOrder.total} /></p><div className="segmented" role="group" aria-label="Forma de pagamento">{PAYMENTS.map(f => <button key={f} aria-pressed={method === f} onClick={() => setMethod(f)}>{f}</button>)}</div>{method === 'Dinheiro' && <><label>Quanto o cliente deu? (opcional)<input inputMode="decimal" value={received} onChange={e => setReceived(e.target.value)} placeholder="Ex.: 100" /></label>{given > 0 && <p className={missing ? 'change missing' : 'change'}>{missing ? 'Faltam' : 'Troco'} <strong>{money(Math.abs(change))}</strong></p>}</>}<div className="modal-foot"><button className="primary-btn wide" disabled={busy || missing} onClick={confirmPayment}>Confirmar recebimento</button></div></div></div>}

    {stockForm && <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) setStockForm(null); }}><div className="modal"><div className="modal-head"><h2>Assados hoje</h2><button className="icon-btn" onClick={() => setStockForm(null)} aria-label="Fechar"><X /></button></div><p className="hint">Informe o total do dia. Assou mais? Aumente o número.</p>{STOCK_TYPES.map(k => <label key={k}>{k}s inteiros<input inputMode="numeric" value={stockForm[k]} onChange={e => setStockForm({ ...stockForm, [k]: e.target.value })} placeholder="Ex.: 30" /></label>)}<div className="modal-foot"><button className="primary-btn wide" onClick={saveStock}>Salvar</button></div></div></div>}

    {deleting !== null && <div className="overlay confirm-overlay" onMouseDown={e => { if (e.target === e.currentTarget) setDeleting(null); }}><div className="confirm-modal"><div className="delete-icon"><Trash2 size={22} /></div><h2>Excluir pedido #{orders.find(o => o.id === deleting)?.number}?</h2><p>Essa ação não pode ser desfeita. Deseja continuar?</p><div className="confirm-actions"><button className="secondary-btn" onClick={() => setDeleting(null)}>Cancelar</button><button className="danger-btn" onClick={confirmDelete}>Sim, excluir</button></div></div></div>}
  </div>;
}

function NavButton({ item, active, count, onClick }: { item: { name: Page; icon: React.ElementType }; active: boolean; count?: number; onClick: () => void }) {
  const Icon = item.icon;
  return <button className={active ? 'side-nav active' : 'side-nav'} onClick={onClick}><Icon size={18} /><span>{item.name}</span>{count !== undefined && count > 0 && <b>{count}</b>}</button>;
}
function SummaryCard({ icon, label, value, helper, tone }: { icon: React.ReactNode; label: string; value: React.ReactNode; helper: string; tone: string }) { return <div className="summary-card"><div className={'summary-icon ' + tone}>{icon}</div><div className="summary-copy"><span>{label}</span><strong>{value}</strong><small>{helper}</small></div></div>; }
function OrderList({ orders, onAdvance, onPay, onUndo, onEdit, onDelete }: { orders: Order[]; onAdvance: (id: string, status: OrderStatus) => void; onPay: (id: string) => void; onUndo: (order: Order) => void; onEdit: (order: Order) => void; onDelete: (id: string) => void }) {
  if (!orders.length) return <div className="empty-state vazio"><img src="/logo-cara-de-frango.webp" alt="" /><b>Nenhum pedido em aberto</b><span>Toque no botão + para registrar.</span></div>;
  return <div className="orders-list">{orders.map(o => <article className={'order-card ' + o.status.toLowerCase()} key={o.id}><div className="order-main"><div className="order-id">#{o.number}</div><div className="order-details"><div className="order-customer-line"><b>{o.customer}</b><span className={'type-badge ' + (o.type === 'Entrega' ? 'delivery' : o.type === 'Retirada' ? 'pickup' : 'local')}>{o.type === 'Entrega' ? <Bike size={12} /> : <ShoppingBag size={12} />}{o.type}</span></div><span className="order-meta"><Clock3 size={14} /> {day(o.createdAt) === day(new Date().toISOString()) ? 'Hoje' : day(o.createdAt)}, {hour(o.createdAt)}</span></div></div><div className="extras"><button onClick={() => imprimirComanda(o)}>Imprimir comanda</button>{o.status === 'Pronto' && o.phone && <button className="zap" onClick={() => avisarPronto(o)}>Avisar no WhatsApp</button>}</div>{o.seller && <p className="autor">Vendido por <b>{o.seller}</b></p>}<ol className="etapas">{(['Preparando', 'Pronto', 'Entregue'] as const).map((e, n) => <li key={e} className={n <= ['Preparando', 'Pronto', 'Entregue'].indexOf(o.status) ? 'feita' : ''}>{e}</li>)}</ol><ul className="order-items">{o.items.map(i => <li key={i.name}><b>{i.qty}×</b> {i.name}</li>)}</ul>{o.note && <p className="order-note">{o.note}</p>}{!!o.fee && <p className="order-meta">Inclui taxa de entrega de {money(o.fee)}</p>}<div className="order-total"><span>Total</span><strong><Valor v={o.total} /></strong></div><div className="order-bottom"><span className={'status-pill ' + o.status.toLowerCase()}>{o.status}{o.payment ? ` · Pago (${o.payment})` : ' · A receber'}</span><div className="order-actions">{o.status === 'Preparando' && <button className="advance-action" onClick={() => onAdvance(o.id, 'Pronto')}>Marcar pronto</button>}{o.status === 'Pronto' && o.payment && <button className="advance-action" onClick={() => onAdvance(o.id, 'Entregue')}>Entregar</button>}{!o.payment && <button className={o.status === 'Preparando' ? 'pay-action' : 'pay-action main'} onClick={() => onPay(o.id)}>Receber</button>}</div><div className="order-links">{o.payment ? <button onClick={() => onUndo(o)}>Desfazer recebimento</button> : <><button onClick={() => onEdit(o)}><Pencil size={14} />Editar</button><button className="delete-action" onClick={() => onDelete(o.id)}><Trash2 size={14} />Excluir</button></>}</div></div></article>)}</div>;
}
