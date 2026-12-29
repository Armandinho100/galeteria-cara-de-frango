import { useState } from 'react';
import { Download, Plus } from 'lucide-react';
import { supabase, fetchAll, dateKey, money } from './db';

export type Produto = { nome: string; preco: number; ativo: boolean };
const KEY = 'cara-de-frango-backup';
const toPrice = (t: string) => Number(t.replace(',', '.'));

export default function Ajustes({ produtos, reload }: { produtos: Produto[]; reload: () => void }) {
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [msg, setMsg] = useState('');
  const [last, setLast] = useState(() => { try { return localStorage.getItem(KEY) ?? ''; } catch { return ''; } });
  const late = !last || Date.now() - new Date(last).getTime() > 7 * 86400000;

  const done = (error: unknown, ok: string) => { setMsg(error ? 'Não salvou. Confira a internet ou se o item já existe.' : ok); reload(); };
  const change = async (nome: string, data: Partial<Produto>) => {
    const { error } = await supabase.from('produtos').update(data).eq('nome', nome);
    done(error, 'Cardápio atualizado.');
  };
  const savePrice = (p: Produto) => {
    const value = toPrice(prices[p.nome] ?? '');
    if (!prices[p.nome]?.trim() || !(value >= 0)) return setMsg('Preço inválido.');
    change(p.nome, { preco: value }).then(() => setPrices(({ [p.nome]: _, ...rest }) => rest));
  };
  const add = async () => {
    const value = toPrice(price);
    if (!name.trim() || !price.trim() || !(value >= 0)) return setMsg('Preencha o nome e um preço válido.');
    const { error } = await supabase.from('produtos').insert({ nome: name.trim(), preco: value });
    if (!error) { setName(''); setPrice(''); }
    done(error, 'Item adicionado.');
  };
  const backup = async () => {
    setMsg('Gerando cópia...');
    try {
      const data: Record<string, unknown> = {};
      for (const [table, key] of [['pedidos', 'numero'], ['assados', 'dia'], ['fechamentos', 'dia'], ['produtos', 'nome']])
        data[table] = await fetchAll(() => supabase.from(table).select('*').order(key));
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      link.download = `backup-cara-de-frango-${dateKey()}.json`;
      link.click();
      const now = new Date().toISOString();
      try { localStorage.setItem(KEY, now); } catch { /* só o lembrete */ }
      setLast(now); setMsg('Cópia baixada. Guarde também no Google Drive.');
    } catch { setMsg('Não foi possível gerar a cópia.'); }
  };

  return <section className="panel caixa-extra">
    {msg && <p className="closed-note" role="status">{msg}</p>}
    <h2>Cardápio e preços</h2>
    {produtos.map(p => <div className={p.ativo ? 'item-row' : 'item-row off'} key={p.nome}>
      <span><b>{p.nome}</b><small>{money(p.preco)}{!p.ativo && ' · oculto'}</small></span>
      <input inputMode="decimal" aria-label={`Novo preço de ${p.nome}`} placeholder="Novo preço" value={prices[p.nome] ?? ''} onChange={e => setPrices({ ...prices, [p.nome]: e.target.value })} />
      <button onClick={() => savePrice(p)}>Salvar</button>
      <button onClick={() => change(p.nome, { ativo: !p.ativo })}>{p.ativo ? 'Ocultar' : 'Mostrar'}</button>
    </div>)}
    <div className="item-row"><input placeholder="Novo item" value={name} onChange={e => setName(e.target.value)} /><input inputMode="decimal" placeholder="Preço" value={price} onChange={e => setPrice(e.target.value)} /><button onClick={add}><Plus size={16} />Adicionar</button></div>
    <h2>Cópia de segurança</h2>
    <p className={late ? 'demo-note' : ''}>{last ? `Última cópia neste aparelho: ${new Date(last).toLocaleDateString('pt-BR')}.` : 'Nenhuma cópia feita neste aparelho.'}{late && ' Faça uma agora (recomendado toda semana).'}</p>
    <button className="primary-btn" onClick={backup}><Download size={18} /> Baixar cópia</button>
  </section>;
}
