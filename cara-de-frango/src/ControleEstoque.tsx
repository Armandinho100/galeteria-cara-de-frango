import { useEffect, useState } from 'react';
import { Lock, Unlock, Plus } from 'lucide-react';
import { supabase } from './db';
import { ITEMS, Estoque, amount } from './Estoque';

type Log = { id: number; descricao: string; autor: string; criado_em: string };

export default function ControleEstoque({ estoque, aberto, openStock, version }: { estoque: Estoque; aberto: boolean; openStock: () => void; version: number }) {
  const [log, setLog] = useState<Log[]>([]);
  useEffect(() => {
    supabase.from('estoque_log').select('id,descricao,autor,criado_em').order('id', { ascending: false }).limit(30).then(({ data }) => setLog(data ?? []));
  }, [version]);

  return <>
    <p className={aberto ? 'ce-status' : 'ce-status travado'}>{aberto ? <Unlock size={18} /> : <Lock size={18} />}{aberto ? 'Liberado para lançar' : 'Travado: libera ao fechar o caixa'}</p>
    <div className="ce-grade">{ITEMS.map(k => <div key={k}>
      <span>{k}</span><b>{estoque[k]?.q == null ? '—' : amount(estoque[k]!.q!)}</b><small>disponível</small>
      <em>Sobra guardada: {amount(estoque[k]?.sobra ?? 0)}</em>
    </div>)}</div>
    <button className="primary-btn wide" onClick={openStock}><Plus size={18} /> {aberto ? 'Lançar estoque' : 'Corrigir estoque'}</button>
    <div className="est-log"><b>Movimentações</b>{!log.length && <p>Nenhum lançamento ainda.</p>}{log.map(l => <p key={l.id}><span>{l.descricao}</span><small>{l.autor} · {new Date(l.criado_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</small></p>)}</div>
  </>;
}
