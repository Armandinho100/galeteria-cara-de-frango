import { useEffect, useState } from 'react';
import {
  ClipboardList, Wallet, Bike, Plus, Search, Clock3, X, AlertTriangle, Pencil, Trash2, ShoppingBag
} from 'lucide-react';

type Page = 'Pedidos' | 'Caixa';
type OrderStatus = 'Preparando' | 'Pronto' | 'Entregue';
const PAYMENTS = ['Dinheiro', 'Pix', 'Cartão'] as const;
type Payment = (typeof PAYMENTS)[number];
type Order = { id: number; customer: string; type: string; note: string; createdAt: string; status: OrderStatus; items: { name: string; qty: number; price: number }[]; total: number; payment?: Payment; paidAt?: string };
type Product = { name: string; price: number };
const STORAGE_KEY = 'cara-de-frango-pedidos';
const money = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const day = (iso: string) => new Date(iso).toLocaleDateString('pt-BR');
const hour = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
// Para mudar o cardápio ou os preços, edite esta lista.
const products: Product[] = [
  { name: 'Galeto inteiro', price: 45 }, { name: 'Galeto banda', price: 25 },
  { name: 'Peixe inteiro', price: 45 }, { name: 'Peixe banda', price: 25 },
  { name: 'Toscana', price: 2 }, { name: 'Farofa', price: 4 }
];
const nav: { name: Page; icon: typeof ClipboardList }[] = [
  { name: 'Pedidos', icon: ClipboardList }, { name: 'Caixa', icon: Wallet }
];
function loadOrders(): Order[] {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(saved) ? saved : [];
  } catch { return []; }
}

export default function App() {
  const [page, setPage] = useState<Page>('Pedidos');
  const [orders, setOrders] = useState<Order[]>(loadOrders);
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [customer, setCustomer] = useState('');
  const [type, setType] = useState('Retirada');
  const [note, setNote] = useState('');
  const [cart, setCart] = useState<Record<string, number>>({});
  const [search, setSearch] = useState('');
  const [saveError, setSaveError] = useState(false);
  const [, setTick] = useState(0);
  const [toast, setToast] = useState<{ text: string; key: number } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);
  const notify = (text: string) => { setToast({ text, key: Date.now() }); navigator.vibrate?.(35); };

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(orders)); setSaveError(false); }
    catch { setSaveError(true); }
  }, [orders]);
  // Redesenha a cada minuto para o caixa zerar na virada do dia.
  useEffect(() => { const t = setInterval(() => setTick(n => n + 1), 60_000); return () => clearInterval(t); }, []);

  const today = day(new Date().toISOString());
  const open = orders.filter(o => !o.payment);
  const paidToday = orders.filter(o => o.paidAt && day(o.paidAt) === today);
  const sum = (list: Order[]) => list.reduce((s, o) => s + o.total, 0);
  const cartItems = products.filter(p => (cart[p.name] || 0) > 0).map(p => ({ ...p, qty: cart[p.name] }));
  const cartTotal = cartItems.reduce((s, p) => s + p.qty * p.price, 0);
  const filtered = open.filter(o => (o.customer + ' ' + o.id + ' ' + o.type).toLowerCase().includes(search.toLowerCase()));
  const update = (id: number, data: Partial<Order>) => setOrders(prev => prev.map(o => o.id === id ? { ...o, ...data } : o));

  const advance = (id: number, data: Partial<Order>) => {
    update(id, data);
    notify(data.payment ? `#${id} recebido no ${data.payment}` : `#${id} está pronto!`);
  };

  const openNew = () => { setEditing(null); setCustomer(''); setType('Retirada'); setNote(''); setCart({}); setModal(true); };
  const openEdit = (order: Order) => {
    setEditing(order.id); setCustomer(order.customer); setType(order.type); setNote(order.note);
    setCart(Object.fromEntries(order.items.map(item => [item.name, item.qty]))); setModal(true);
  };
  const saveOrder = () => {
    if (!cartItems.length) return;
    const data = { customer: customer.trim() || 'Cliente balcão', type, note: note.trim(), items: cartItems.map(p => ({ name: p.name, qty: p.qty, price: p.price })), total: cartTotal };
    if (editing !== null) update(editing, data);
    else {
      const id = Math.max(...orders.map(o => o.id), 100) + 1;
      setOrders(prev => [...prev, { id, ...data, createdAt: new Date().toISOString(), status: 'Preparando' }]);
    }
    setModal(false); setEditing(null); setPage('Pedidos');
    notify(editing !== null ? 'Pedido atualizado' : 'Pedido registrado!');
  };
  const confirmDelete = () => { if (deleting !== null) setOrders(prev => prev.filter(o => o.id !== deleting)); setDeleting(null); };

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><img src="/logo-cara-de-frango.webp" alt="Logo Cara de Frango" /><div><strong>Cara de Frango</strong><small>GESTÃO DA LOJA</small></div></div>
      <nav>{nav.map(n => <NavButton key={n.name} item={n} active={page === n.name} count={n.name === 'Pedidos' ? open.length : undefined} onClick={() => setPage(n.name)} />)}</nav>
    </aside>

    <main className="main-area">
      <header className="topbar">
        <div className="mobile-brand"><img src="/logo-cara-de-frango.webp" alt="" /> <span>Cara de Frango</span></div>
        <div className="breadcrumb">Operação <span>/</span> <b>{page}</b></div>
        <div className="top-actions"><span className="today">{new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>
      </header>

      <div className="content-area">
        <div className="page-heading">
          <div><h1>{page}</h1><p>{page === 'Pedidos' ? 'Pedidos em aberto.' : 'O que foi recebido hoje.'}</p></div>
        </div>

        {saveError && <p className="demo-note">Não foi possível salvar neste aparelho. Anote os pedidos.</p>}

        {page === 'Pedidos' && <section className="panel orders-panel"><div className="section-heading orders-heading"><div className="search-box"><Search size={17} /><input placeholder="Buscar pedido ou cliente" value={search} onChange={e => setSearch(e.target.value)} /></div></div><OrderList orders={filtered} onUpdate={advance} onEdit={openEdit} onDelete={setDeleting} /></section>}

        {page === 'Caixa' && <><div className="summary-grid"><SummaryCard icon={<Wallet />} label="Total de hoje" value={money(sum(paidToday))} helper={paidToday.length + ' pedido(s)'} tone="green" />{PAYMENTS.map(f => <SummaryCard key={f} icon={<Wallet />} label={f} value={money(sum(paidToday.filter(o => o.payment === f)))} helper="Recebido hoje" tone="dark" />)}</div><section className="panel"><div className="section-heading"><div><h2>Recebimentos</h2></div></div>{!paidToday.length && <div className="empty-state"><Wallet size={30} /><b>Nenhum recebimento hoje</b></div>}{paidToday.map(o => <div className="report-line" key={o.id}><span>#{o.id} · {o.customer} · {hour(o.paidAt!)} · {o.payment}</span><b>{money(o.total)}</b><button className="text-link" onClick={() => update(o.id, { payment: undefined, paidAt: undefined, status: 'Pronto' })}>Desfazer</button></div>)}</section></>}
      </div>
    </main>

    {!modal && deleting === null && <button className={open.length ? 'fab' : 'fab pulse'} onClick={openNew} aria-label="Novo pedido"><Plus size={26} /></button>}
    {toast && <div className="toast" role="status" key={toast.key}>✓ {toast.text}</div>}

    <nav className="mobile-nav">
      {nav.map(n => <button key={n.name} className={page === n.name ? 'mobile-nav-item active' : 'mobile-nav-item'} onClick={() => setPage(n.name)}><n.icon size={19} /><span>{n.name}</span>{n.name === 'Pedidos' && open.length > 0 && <i>{open.length}</i>}</button>)}
    </nav>

    {modal && <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) setModal(false); }}><div className="modal"><div className="modal-head"><div><div className="eyebrow">OPERAÇÃO</div><h2>{editing !== null ? `Editar pedido #${editing}` : 'Novo pedido'}</h2></div><button className="icon-btn" onClick={() => setModal(false)} aria-label="Fechar"><X /></button></div><label>Nome do cliente<input value={customer} onChange={e => setCustomer(e.target.value)} placeholder="Ex.: Maria, mesa 2..." /></label><div className="segmented" role="group" aria-label="Modalidade">{['Retirada', 'Entrega', 'Consumo local'].map(t => <button key={t} type="button" aria-pressed={type === t} onClick={() => setType(t)}>{t}</button>)}</div><label>Endereço ou observações<input value={note} onChange={e => setNote(e.target.value)} placeholder="Opcional" /></label><div className="modal-label">Itens do pedido</div><div className="product-picker">{products.map(p => <div className="pick-row" key={p.name}><div><b>{p.name}</b><small>{money(p.price)}</small></div><div className="qty"><button onClick={() => setCart(c => ({ ...c, [p.name]: Math.max(0, (c[p.name] || 0) - 1) }))}>−</button><b key={cart[p.name] || 0} className="pop">{cart[p.name] || 0}</b><button onClick={() => setCart(c => ({ ...c, [p.name]: (c[p.name] || 0) + 1 }))}>+</button></div></div>)}</div><div className="modal-foot"><div><small>Total do pedido</small><strong>{money(cartTotal)}</strong></div><button className="primary-btn" disabled={!cartItems.length} onClick={saveOrder}>{editing !== null ? 'Salvar alterações' : 'Registrar pedido'}</button></div><p className="notice"><AlertTriangle size={14} /> Os pedidos ficam salvos somente neste aparelho.</p></div></div>}

    {deleting !== null && <div className="overlay confirm-overlay" onMouseDown={e => { if (e.target === e.currentTarget) setDeleting(null); }}><div className="confirm-modal"><div className="delete-icon"><Trash2 size={22} /></div><h2>Excluir pedido #{deleting}?</h2><p>Essa ação não pode ser desfeita. Deseja continuar?</p><div className="confirm-actions"><button className="secondary-btn" onClick={() => setDeleting(null)}>Cancelar</button><button className="danger-btn" onClick={confirmDelete}>Sim, excluir</button></div></div></div>}
  </div>;
}

function NavButton({ item, active, count, onClick }: { item: { name: Page; icon: typeof ClipboardList }; active: boolean; count?: number; onClick: () => void }) {
  const Icon = item.icon;
  return <button className={active ? 'side-nav active' : 'side-nav'} onClick={onClick}><Icon size={18} /><span>{item.name}</span>{count !== undefined && count > 0 && <b>{count}</b>}</button>;
}
function SummaryCard({ icon, label, value, helper, tone }: { icon: React.ReactNode; label: string; value: string; helper: string; tone: string }) { return <div className="summary-card"><div className={'summary-icon ' + tone}>{icon}</div><div className="summary-copy"><span>{label}</span><strong>{value}</strong><small>{helper}</small></div></div>; }
function OrderList({ orders, onUpdate, onEdit, onDelete }: { orders: Order[]; onUpdate: (id: number, data: Partial<Order>) => void; onEdit: (order: Order) => void; onDelete: (id: number) => void }) {
  if (!orders.length) return <div className="empty-state"><ClipboardList size={30} /><b>Nenhum pedido em aberto</b><span>Toque no botão + para registrar.</span></div>;
  return <div className="orders-list">{orders.map(o => <article className={'order-card ' + o.status.toLowerCase()} key={o.id}><div className="order-main"><div className="order-id">#{o.id}</div><div className="order-details"><div className="order-customer-line"><b>{o.customer}</b><span className={'type-badge ' + (o.type === 'Entrega' ? 'delivery' : o.type === 'Retirada' ? 'pickup' : 'local')}>{o.type === 'Entrega' ? <Bike size={12} /> : <ShoppingBag size={12} />}{o.type}</span></div><span className="order-meta"><Clock3 size={14} /> {day(o.createdAt) === day(new Date().toISOString()) ? 'Hoje' : day(o.createdAt)}, {hour(o.createdAt)}</span></div></div><ul className="order-items">{o.items.map(i => <li key={i.name}><b>{i.qty}×</b> {i.name}</li>)}</ul>{o.note && <p className="order-note">{o.note}</p>}<div className="order-total"><span>Total</span><strong>{money(o.total)}</strong></div><div className="order-bottom"><span className={'status-pill ' + o.status.toLowerCase()}>{o.status === 'Pronto' ? 'Pronto · receber em' : o.status}</span><div className={o.status === 'Pronto' ? 'order-actions paying' : 'order-actions'}><button className="edit-action" onClick={() => onEdit(o)}><Pencil size={13} />Editar</button><button className="delete-action" onClick={() => onDelete(o.id)}><Trash2 size={13} />Excluir</button>{o.status === 'Preparando' ? <button className="advance-action" onClick={() => onUpdate(o.id, { status: 'Pronto' })}>Marcar pronto</button> : PAYMENTS.map(f => <button key={f} className="advance-action" onClick={() => onUpdate(o.id, { status: 'Entregue', payment: f, paidAt: new Date().toISOString() })}>{f}</button>)}</div></div></article>)}</div>;
}
