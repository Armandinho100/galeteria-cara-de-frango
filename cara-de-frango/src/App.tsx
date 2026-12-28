import { useMemo, useState } from 'react';
import {
  LayoutDashboard, ClipboardList, ChefHat, Package, Wallet, Bike, Utensils,
  Plus, Search, Bell, ChevronDown, Clock3, X, ArrowDownRight, ArrowUpRight,
  AlertTriangle, Flame, Fish, CircleDollarSign, Pencil, Trash2, MoreHorizontal,
  BarChart3, Settings, Store, CheckCircle2, ShoppingBag, Menu, ChevronRight
} from 'lucide-react';

type Page = 'Visão geral' | 'Pedidos' | 'Cozinha' | 'Estoque' | 'Caixa' | 'Produtos' | 'Relatórios' | 'Configurações';
type OrderStatus = 'Novo' | 'Preparando' | 'Pronto' | 'Saiu para entrega' | 'Entregue';
type Order = { id: number; customer: string; channel: string; type: string; time: string; status: OrderStatus; items: { name: string; qty: number; price: number }[]; total: number };
type Product = { name: string; price: number; kind: string };
const money = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const initialOrders: Order[] = [
  { id: 104, customer: 'Marcos', channel: 'WhatsApp', type: 'Entrega', time: '11:42', status: 'Preparando', items: [{ name: 'Galeto inteiro', qty: 1, price: 45 }, { name: 'Farofa', qty: 1, price: 4 }], total: 49 },
  { id: 103, customer: 'Ana Paula', channel: 'Balcão', type: 'Retirada', time: '11:38', status: 'Pronto', items: [{ name: 'Peixe banda', qty: 1, price: 25 }, { name: 'Toscana', qty: 3, price: 2 }], total: 31 },
  { id: 102, customer: 'Carlos', channel: 'WhatsApp', type: 'Entrega', time: '11:31', status: 'Saiu para entrega', items: [{ name: 'Galeto banda', qty: 2, price: 25 }], total: 50 },
  { id: 101, customer: 'Pedido balcão', channel: 'Balcão', type: 'Consumo local', time: '11:25', status: 'Novo', items: [{ name: 'Galeto inteiro', qty: 1, price: 45 }], total: 45 }
];
const initialProducts: Product[] = [
  { name: 'Galeto inteiro', price: 45, kind: 'Galeto' }, { name: 'Galeto banda', price: 25, kind: 'Galeto' },
  { name: 'Peixe inteiro', price: 45, kind: 'Peixe' }, { name: 'Peixe banda', price: 25, kind: 'Peixe' },
  { name: 'Toscana', price: 2, kind: 'Acompanhamento' }, { name: 'Farofa', price: 4, kind: 'Acompanhamento' }
];
const primaryNav: { name: Page; icon: typeof LayoutDashboard }[] = [
  { name: 'Visão geral', icon: LayoutDashboard }, { name: 'Pedidos', icon: ClipboardList },
  { name: 'Cozinha', icon: ChefHat }, { name: 'Estoque', icon: Package }, { name: 'Caixa', icon: Wallet }
];
const secondaryNav: { name: Page; icon: typeof LayoutDashboard }[] = [
  { name: 'Produtos', icon: ShoppingBag }, { name: 'Relatórios', icon: BarChart3 }, { name: 'Configurações', icon: Settings }
];

export default function App() {
  const [page, setPage] = useState<Page>('Visão geral');
  const [orders, setOrders] = useState(initialOrders);
  const [products] = useState(initialProducts);
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [customer, setCustomer] = useState('');
  const [channel, setChannel] = useState('Balcão');
  const [type, setType] = useState('Retirada');
  const [cart, setCart] = useState<Record<string, number>>({});
  const [stock, setStock] = useState({ rawChicken: 18, rawFish: 10, wholeChicken: 12, wholeFish: 8, toscana: 45, farofa: 22 });
  const [cashOpen, setCashOpen] = useState(true);
  const [search, setSearch] = useState('');

  const pending = orders.filter(o => o.status !== 'Entregue').length;
  const delivered = orders.filter(o => o.status === 'Entregue');
  const totalToday = delivered.reduce((sum, o) => sum + o.total, 0) + 76;
  const cartItems = products.filter(p => (cart[p.name] || 0) > 0).map(p => ({ ...p, qty: cart[p.name] }));
  const cartTotal = cartItems.reduce((sum, p) => sum + p.qty * p.price, 0);
  const filtered = useMemo(() => orders.filter(o => (o.customer + ' ' + o.id + ' ' + o.channel + ' ' + o.type).toLowerCase().includes(search.toLowerCase())), [orders, search]);
  const setStatus = (id: number, status: OrderStatus) => setOrders(prev => prev.map(o => o.id === id ? { ...o, status } : o));
  const next = (s: OrderStatus): OrderStatus => s === 'Novo' ? 'Preparando' : s === 'Preparando' ? 'Pronto' : s === 'Pronto' ? 'Saiu para entrega' : 'Entregue';
  const labelNext = (s: OrderStatus) => s === 'Novo' ? 'Iniciar preparo' : s === 'Preparando' ? 'Marcar pronto' : s === 'Pronto' ? 'Saiu para entrega' : 'Confirmar entrega';

  const openNew = () => { setEditing(null); setCustomer(''); setChannel('Balcão'); setType('Retirada'); setCart({}); setModal(true); };
  const openEdit = (order: Order) => {
    setEditing(order.id); setCustomer(order.customer); setChannel(order.channel); setType(order.type);
    setCart(Object.fromEntries(order.items.map(item => [item.name, item.qty]))); setModal(true);
  };
  const saveOrder = () => {
    if (!cartItems.length) return;
    if (editing !== null) {
      setOrders(prev => prev.map(o => o.id === editing ? { ...o, customer: customer.trim() || 'Cliente balcão', channel, type, items: cartItems.map(p => ({ name: p.name, qty: p.qty, price: p.price })), total: cartTotal } : o));
    } else {
      const id = Math.max(...orders.map(o => o.id), 100) + 1;
      const now = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      setOrders(prev => [{ id, customer: customer.trim() || 'Cliente balcão', channel, type, time: now, status: 'Novo', items: cartItems.map(p => ({ name: p.name, qty: p.qty, price: p.price })), total: cartTotal }, ...prev]);
      setPage('Pedidos');
    }
    setCart({}); setModal(false); setEditing(null);
  };
  const confirmDelete = () => { if (deleting !== null) setOrders(prev => prev.filter(o => o.id !== deleting)); setDeleting(null); };
  const go = (nextPage: Page) => { setPage(nextPage); setMoreOpen(false); };

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><img src="/logo-cara-de-frango.webp" alt="Logo Cara de Frango" /><div><strong>Cara de Frango</strong><small>GESTÃO DA LOJA</small></div></div>
      <div className="store-pill"><span className="live-dot" /> Loja em funcionamento <ChevronDown size={14} /></div>
      <div className="nav-label">OPERAÇÃO</div>
      <nav>{primaryNav.map(n => <NavButton key={n.name} item={n} active={page === n.name} count={n.name === 'Pedidos' ? pending : undefined} onClick={() => go(n.name)} />)}</nav>
      <div className="nav-label secondary-label">GESTÃO</div>
      <nav>{secondaryNav.map(n => <NavButton key={n.name} item={n} active={page === n.name} onClick={() => go(n.name)} />)}</nav>
      <div className="sidebar-bottom"><div className="user-avatar">E</div><div><strong>Equipe da loja</strong><small>Acesso interno</small></div><ChevronDown size={15} /></div>
    </aside>

    <main className="main-area">
      <header className="topbar">
        <div className="mobile-brand"><img src="/logo-cara-de-frango.webp" alt="" /> <span>Cara de Frango</span></div>
        <div className="breadcrumb">Operação <span>/</span> <b>{page}</b></div>
        <div className="top-actions"><span className="today">Segunda-feira, 28 de dezembro</span><button className="icon-btn" aria-label="Notificações"><Bell size={18} /><i /></button><div className="avatar">E</div></div>
      </header>

      <div className="content-area">
        <div className="page-heading">
          <div><div className="eyebrow">PAINEL DE OPERAÇÃO</div><h1>{page === 'Visão geral' ? 'Bom dia, equipe!' : page}</h1><p>{page === 'Visão geral' ? 'Acompanhe o movimento da loja em um só lugar.' : page === 'Pedidos' ? 'Consulte, atualize e organize os pedidos.' : page === 'Cozinha' ? 'Pedidos organizados por etapa de preparo.' : page === 'Estoque' ? 'Disponibilidade dos produtos e insumos.' : page === 'Caixa' ? 'Acompanhe as movimentações do caixa.' : page === 'Produtos' ? 'Cardápio e preços cadastrados.' : page === 'Relatórios' ? 'Indicadores resumidos da operação.' : 'Preferências e informações da loja.'}</p></div>
          <button className="primary-btn" onClick={openNew}><Plus size={18} /><span>Novo pedido</span></button>
        </div>

        {page === 'Visão geral' && <>
          <div className="summary-grid">
            <SummaryCard icon={<ClipboardList />} label="Pedidos em aberto" value={String(pending)} helper="Precisam de atenção" tone="orange" />
            <SummaryCard icon={<CircleDollarSign />} label="Vendas registradas" value={money(totalToday)} helper="Total demonstrativo" tone="green" />
            <SummaryCard icon={<ChefHat />} label="Galeto pronto" value={String(stock.wholeChicken)} helper="Unidades disponíveis" tone="dark" />
            <SummaryCard icon={<Bike />} label="Em entrega" value={String(orders.filter(o => o.status === 'Saiu para entrega').length)} helper="A caminho do cliente" tone="blue" />
          </div>
          <button className="cash-shortcut" onClick={() => go('Caixa')}><span className="cash-shortcut-icon"><Wallet size={21} /></span><span className="cash-shortcut-copy"><b>Acessar caixa</b><small>{cashOpen ? 'Caixa aberto · acompanhe as movimentações' : 'Caixa fechado · toque para abrir'}</small></span><span className="cash-shortcut-action">Abrir caixa <ChevronRight size={16} /></span></button>
          <section className="panel orders-panel">
            <div className="section-heading"><div><h2>Pedidos recentes</h2><p>Veja o andamento e gerencie cada pedido.</p></div><button className="text-link" onClick={() => go('Pedidos')}>Ver todos <ChevronRight size={15} /></button></div>
            <OrderList orders={orders.slice(0, 5)} onStatus={setStatus} next={next} labelNext={labelNext} onEdit={openEdit} onDelete={setDeleting} />
          </section>
          <div className="lower-grid">
            <section className="panel"><div className="section-heading"><div><h2>Estoque rápido</h2><p>Itens prontos para venda</p></div><button className="text-link" onClick={() => go('Estoque')}>Ver estoque <ChevronRight size={15} /></button></div><StockLine icon={<Flame />} name="Galeto inteiro" value={stock.wholeChicken} unit="un." /><StockLine icon={<Fish />} name="Peixe inteiro" value={stock.wholeFish} unit="un." /><StockLine icon={<Package />} name="Toscana" value={stock.toscana} unit="un." /></section>
            <section className="panel quick-note"><div className="quick-note-icon"><CheckCircle2 size={20} /></div><div><h3>Operação organizada</h3><p>Use a lista de pedidos para atualizar o preparo, conferir a modalidade e corrigir informações sem sair do painel.</p></div></section>
          </div>
        </>}

        {page === 'Pedidos' && <section className="panel orders-panel"><div className="section-heading orders-heading"><div><h2>Todos os pedidos</h2><p>{orders.length} pedidos registrados nesta demonstração</p></div><div className="search-box"><Search size={17} /><input placeholder="Buscar pedido ou cliente" value={search} onChange={e => setSearch(e.target.value)} /></div></div><OrderList orders={filtered} onStatus={setStatus} next={next} labelNext={labelNext} onEdit={openEdit} onDelete={setDeleting} /></section>}

        {page === 'Cozinha' && <div className="kitchen-grid">{(['Novo', 'Preparando', 'Pronto'] as OrderStatus[]).map(s => <section className="kitchen-col" key={s}><div className="kitchen-title"><h2>{s}</h2><span>{orders.filter(o => o.status === s).length}</span></div>{orders.filter(o => o.status === s).map(o => <div className="kitchen-card" key={o.id}><div className="order-top"><b>#{o.id}</b><span><Clock3 size={13} /> {o.time}</span></div><strong>{o.customer}</strong><small>{o.type} · {o.channel}</small>{o.items.map(i => <p key={i.name}>{i.qty}× {i.name}</p>)}<button className="primary-btn full-btn" onClick={() => setStatus(o.id, next(s))}>{labelNext(s)}</button></div>)}</section>)}</div>}

        {page === 'Estoque' && <><div className="stock-section"><h2>Produtos prontos para venda</h2><div className="stock-cards"><StockCard name="Galetos inteiros" value={stock.wholeChicken} unit="unidades" icon={<Flame />} /><StockCard name="Peixes inteiros" value={stock.wholeFish} unit="unidades" icon={<Fish />} /></div></div><div className="stock-section"><h2>Matéria-prima</h2><div className="stock-cards"><StockCard name="Frangos crus" value={stock.rawChicken} unit="unidades" icon={<Package />} /><StockCard name="Peixes crus" value={stock.rawFish} unit="unidades" icon={<Fish />} /></div></div><div className="stock-section"><h2>Acompanhamentos</h2><div className="stock-cards"><StockCard name="Toscana" value={stock.toscana} unit="unidades" icon={<Flame />} /><StockCard name="Farofa" value={stock.farofa} unit="porções" icon={<Utensils />} /></div></div><section className="panel"><div className="section-heading"><div><h2>Ajuste demonstrativo</h2><p>Os controles alteram apenas os dados locais desta demonstração.</p></div></div><div className="adjust"><button onClick={() => setStock(s => ({ ...s, wholeChicken: s.wholeChicken + 1 }))}>+ 1 galeto pronto</button><button onClick={() => setStock(s => ({ ...s, rawChicken: s.rawChicken + 1 }))}>+ 1 frango cru</button><button onClick={() => setStock(s => ({ ...s, wholeFish: s.wholeFish + 1 }))}>+ 1 peixe pronto</button></div></section></>}

        {page === 'Caixa' && <><div className="cash-banner"><div><span className="live-dot" /> <b>{cashOpen ? 'Caixa aberto' : 'Caixa fechado'}</b><small>{cashOpen ? 'O caixa está em funcionamento.' : 'Abra o caixa para iniciar a operação.'}</small></div><button className={cashOpen ? 'secondary-btn' : 'primary-btn'} onClick={() => setCashOpen(v => !v)}>{cashOpen ? 'Fechar caixa' : 'Abrir caixa'}</button></div><div className="summary-grid"><SummaryCard icon={<Wallet />} label="Saldo inicial" value="R$ 150,00" helper="Valor demonstrativo" tone="dark" /><SummaryCard icon={<ArrowUpRight />} label="Entradas" value={money(totalToday)} helper="Vendas registradas" tone="green" /><SummaryCard icon={<ArrowDownRight />} label="Saídas" value="R$ 0,00" helper="Nenhuma saída lançada" tone="orange" /><SummaryCard icon={<CircleDollarSign />} label="Saldo esperado" value={money(150 + totalToday)} helper="Saldo demonstrativo" tone="blue" /></div><section className="panel"><div className="section-heading"><div><h2>Movimentações</h2><p>As movimentações reais serão integradas ao banco de dados.</p></div></div><div className="empty-state"><Wallet size={30} /><b>Nenhuma movimentação lançada</b><span>O controle completo de caixa será implementado na próxima etapa.</span></div></section></>}

        {page === 'Produtos' && <section className="panel"><div className="section-heading"><div><h2>Cardápio cadastrado</h2><p>Produtos e preços disponíveis para registrar pedidos.</p></div></div><div className="product-list">{products.map(p => <div className="product-row" key={p.name}><span className="product-symbol"><Utensils size={17} /></span><div><b>{p.name}</b><small>{p.kind}</small></div><strong>{money(p.price)}</strong></div>)}</div><p className="demo-note">O cadastro e a edição de produtos serão conectados ao banco de dados na próxima etapa.</p></section>}

        {page === 'Relatórios' && <><div className="summary-grid"><SummaryCard icon={<ClipboardList />} label="Pedidos registrados" value={String(orders.length)} helper="Nesta demonstração" tone="orange" /><SummaryCard icon={<CircleDollarSign />} label="Vendas concluídas" value={money(totalToday)} helper="Valor demonstrativo" tone="green" /><SummaryCard icon={<Bike />} label="Entregas" value={String(orders.filter(o => o.type === 'Entrega').length)} helper="Pedidos de entrega" tone="blue" /><SummaryCard icon={<ShoppingBag />} label="Retiradas" value={String(orders.filter(o => o.type === 'Retirada').length)} helper="Pedidos para retirada" tone="dark" /></div><section className="panel"><div className="section-heading"><div><h2>Resumo por situação</h2><p>Distribuição dos pedidos cadastrados.</p></div></div>{(['Novo', 'Preparando', 'Pronto', 'Saiu para entrega', 'Entregue'] as OrderStatus[]).map(s => <div className="report-line" key={s}><span>{s}</span><b>{orders.filter(o => o.status === s).length}</b></div>)}</section></>}

        {page === 'Configurações' && <section className="panel settings-panel"><span className="settings-icon"><Store size={22} /></span><h2>Cara de Frango</h2><p>Configurações gerais da loja e preferências do sistema.</p><div className="setting-item"><span>Nome da loja</span><b>Cara de Frango</b></div><div className="setting-item"><span>Status da operação</span><b><i className="live-dot" /> Em funcionamento</b></div><div className="setting-item"><span>Armazenamento</span><b>Dados locais de demonstração</b></div><p className="demo-note">As configurações avançadas serão liberadas junto com a integração do banco de dados e o controle de acesso.</p></section>}

        <footer>Protótipo funcional · Dados locais de demonstração · Cara de Frango</footer>
      </div>
    </main>

    <nav className="mobile-nav">
      <button className={page === 'Visão geral' ? 'mobile-nav-item active' : 'mobile-nav-item'} onClick={() => go('Visão geral')}><LayoutDashboard size={19} /><span>Início</span></button>
      <button className={page === 'Pedidos' ? 'mobile-nav-item active' : 'mobile-nav-item'} onClick={() => go('Pedidos')}><ClipboardList size={19} /><span>Pedidos</span>{pending > 0 && <i>{pending}</i>}</button>
      <button className={page === 'Caixa' ? 'mobile-nav-item active' : 'mobile-nav-item'} onClick={() => go('Caixa')}><Wallet size={19} /><span>Caixa</span></button>
      <button className={moreOpen || secondaryNav.some(n => n.name === page) || page === 'Cozinha' || page === 'Estoque' ? 'mobile-nav-item active' : 'mobile-nav-item'} onClick={() => setMoreOpen(v => !v)}><MoreHorizontal size={20} /><span>Mais</span></button>
    </nav>
    {moreOpen && <><button className="more-backdrop" aria-label="Fechar menu" onClick={() => setMoreOpen(false)} /><div className="mobile-more-menu"><div className="more-menu-title">Mais opções <button onClick={() => setMoreOpen(false)}><X size={18} /></button></div>{[...primaryNav.slice(2, 4), ...secondaryNav].map(n => <button key={n.name} onClick={() => go(n.name)}><n.icon size={18} /><span>{n.name}</span><ChevronRight size={16} /></button>)}</div></>}

    {modal && <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) setModal(false); }}><div className="modal"><div className="modal-head"><div><div className="eyebrow">OPERAÇÃO</div><h2>{editing !== null ? `Editar pedido #${editing}` : 'Novo pedido'}</h2></div><button className="icon-btn" onClick={() => setModal(false)} aria-label="Fechar"><X /></button></div><label>Nome do cliente<input value={customer} onChange={e => setCustomer(e.target.value)} placeholder="Ex.: Maria, mesa 2..." /></label><div className="two-fields"><label>Origem<select value={channel} onChange={e => setChannel(e.target.value)}><option>Balcão</option><option>WhatsApp</option><option>Mesa</option><option>Encomenda</option></select></label><label>Modalidade<select value={type} onChange={e => setType(e.target.value)}><option>Retirada</option><option>Entrega</option><option>Consumo local</option></select></label></div><div className="modal-label">Itens do pedido</div><div className="product-picker">{products.map(p => <div className="pick-row" key={p.name}><div><b>{p.name}</b><small>{money(p.price)}</small></div><div className="qty"><button onClick={() => setCart(c => ({ ...c, [p.name]: Math.max(0, (c[p.name] || 0) - 1) }))}>−</button><b>{cart[p.name] || 0}</b><button onClick={() => setCart(c => ({ ...c, [p.name]: (c[p.name] || 0) + 1 }))}>+</button></div></div>)}</div><div className="modal-foot"><div><small>Total do pedido</small><strong>{money(cartTotal)}</strong></div><button className="primary-btn" disabled={!cartItems.length} onClick={saveOrder}>{editing !== null ? 'Salvar alterações' : 'Registrar pedido'}</button></div><p className="notice"><AlertTriangle size={14} /> Demonstração: alterações salvas apenas nesta sessão; o banco de dados ainda não está conectado.</p></div></div>}

    {deleting !== null && <div className="overlay confirm-overlay" onMouseDown={e => { if (e.target === e.currentTarget) setDeleting(null); }}><div className="confirm-modal"><div className="delete-icon"><Trash2 size={22} /></div><h2>Excluir pedido #{deleting}?</h2><p>Essa ação removerá o pedido da lista desta demonstração. Deseja continuar?</p><div className="confirm-actions"><button className="secondary-btn" onClick={() => setDeleting(null)}>Cancelar</button><button className="danger-btn" onClick={confirmDelete}>Sim, excluir</button></div></div></div>}
  </div>;
}

function NavButton({ item, active, count, onClick }: { item: { name: Page; icon: typeof LayoutDashboard }; active: boolean; count?: number; onClick: () => void }) {
  const Icon = item.icon;
  return <button className={active ? 'side-nav active' : 'side-nav'} onClick={onClick}><Icon size={18} /><span>{item.name}</span>{count !== undefined && count > 0 && <b>{count}</b>}</button>;
}
function SummaryCard({ icon, label, value, helper, tone }: { icon: React.ReactNode; label: string; value: string; helper: string; tone: string }) { return <div className="summary-card"><div className={'summary-icon ' + tone}>{icon}</div><div className="summary-copy"><span>{label}</span><strong>{value}</strong><small>{helper}</small></div></div>; }
function StockLine({ icon, name, value, unit }: { icon: React.ReactNode; name: string; value: number; unit: string }) { return <div className="stock-line"><div className="stock-icon">{icon}</div><b>{name}</b><strong>{value} <small>{unit}</small></strong></div>; }
function StockCard({ name, value, unit, icon }: { name: string; value: number; unit: string; icon: React.ReactNode }) { return <div className="stock-card"><div className="stock-icon">{icon}</div><span>{name}</span><strong>{value}</strong><small>{unit} · demonstração</small></div>; }
function OrderList({ orders, onStatus, next, labelNext, onEdit, onDelete }: { orders: Order[]; onStatus: (id: number, s: OrderStatus) => void; next: (s: OrderStatus) => OrderStatus; labelNext: (s: OrderStatus) => string; onEdit: (order: Order) => void; onDelete: (id: number) => void }) {
  if (!orders.length) return <div className="empty-state"><ClipboardList size={30} /><b>Nenhum pedido encontrado</b><span>Experimente ajustar a busca ou registre um novo pedido.</span></div>;
  return <div className="orders-list">{orders.map(o => <article className="order-card" key={o.id}><div className="order-main"><div className="order-id">#{o.id}</div><div className="order-details"><div className="order-customer-line"><b>{o.customer}</b><span className={'type-badge ' + (o.type === 'Entrega' ? 'delivery' : o.type === 'Retirada' ? 'pickup' : 'local')}>{o.type === 'Entrega' ? <Bike size={12} /> : <ShoppingBag size={12} />}{o.type}</span></div><span className="order-meta">{o.channel} <i /> <Clock3 size={12} /> {o.time}</span><small>{o.items.map(i => `${i.qty}× ${i.name}`).join(', ')}</small></div><div className="order-value">{money(o.total)}</div></div><div className="order-bottom"><span className={'status-pill ' + o.status.toLowerCase().replace(/\s+/g, '-')}>{o.status}</span><div className="order-actions"><button className="edit-action" onClick={() => onEdit(o)}><Pencil size={13} />Editar</button><button className="delete-action" onClick={() => onDelete(o.id)}><Trash2 size={13} />Excluir</button>{o.status !== 'Entregue' && <button className="advance-action" onClick={() => onStatus(o.id, next(o.status))}>{labelNext(o.status)}</button>}</div></div></article>)}</div>;
}
