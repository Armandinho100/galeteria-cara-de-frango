import { useEffect, useRef, useState } from 'react';
import { X, Lock, Unlock, Minus, Plus } from 'lucide-react';
import { supabase } from './db';

export const ITEMS = ['Galeto', 'Peixe', 'Farofa'] as const;
export type Item = (typeof ITEMS)[number];
export type Estoque = Partial<Record<Item, { q: number | null; sobra: number }>>;
export const amount = (v: number) => v.toLocaleString('pt-BR');

export default function EstoqueModal({ estoque, aberto, owner, close, done, reload }: { estoque: Estoque; aberto: boolean; owner: boolean; close: () => void; done: (msg: string) => void; reload: () => void }) {
  const [motivo, setMotivo] = useState('');
  const [log, setLog] = useState<{ id: number; descricao: string; autor: string; criado_em: string }[]>([]);
  useEffect(() => {
    supabase.from('estoque_log').select('id,descricao,autor,criado_em').order('id', { ascending: false }).limit(10).then(({ data }) => setLog(data ?? []));
  }, [aberto]);
  const [values, setValues] = useState<Partial<Record<Item, string>>>({});
  const [somar, setSomar] = useState<Partial<Record<Item, boolean>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const id = useRef(crypto.randomUUID());
  const lock = useRef(false);
  // Guarda o que foi enviado: tentar de novo repete exatamente o mesmo lançamento.
  const sent = useRef<Record<string, unknown> | null>(null);
  const [failed, setFailed] = useState(false);

  const rows = ITEMS.map(k => {
    const q = estoque[k]?.q ?? 0, sobra = estoque[k]?.sobra ?? 0;
    const base = q + sobra;
    const text = (values[k] ?? '').trim();
    const n = Number(text.replace(',', '.'));
    const filled = text !== '';
    const valid = filled && Number.isFinite(n) && n >= 0;
    // Sem nada guardado não há o que perguntar: vale o número digitado.
    const choice = base === 0 ? false : somar[k];
    const result = valid && choice !== undefined ? (choice ? base + n : n) : null;
    return { k, q, sobra, base, n, filled, valid, choice, result };
  });
  const filled = rows.filter(r => r.filled);
  const ready = filled.length > 0 && filled.every(r => r.valid && r.choice !== undefined);

  const save = async () => {
    if (lock.current) return;
    if (!sent.current && !ready) return setError(`Toque em "Somar" ou "Ficar só com" em: ${filled.filter(r => !r.valid || r.choice === undefined).map(r => r.k).join(', ')}.`);
    lock.current = true; setBusy(true); setError('');
    const p = sent.current ??= Object.fromEntries(filled.map(r => [r.k, { valor: r.n, somar: r.choice }]));
    const { error } = await supabase.rpc('lancar_estoque', { p_id: id.current, p });
    lock.current = false; setBusy(false);
    if (error?.message.includes('TRAVADO')) { sent.current = null; reload(); return setError('Já houve venda: o estoque travou.'); }
    if (error) { setFailed(true); return setError('Sem resposta do banco. Toque em Tentar de novo, ou feche e confira os números antes de lançar outra vez.'); }
    done('Estoque atualizado');
  };

  // Botões − e + mudam a quantidade a lançar, sem ficar abaixo de zero.
  const step = (k: Item, by: number) => setValues(v => ({ ...v, [k]: amount(Math.max(0, (Number((v[k] ?? '').replace(',', '.')) || 0) + by)).replace(/\./g, '') }));
  const liberar = async () => {
    setBusy(true); setError('');
    const { error } = await supabase.rpc('liberar_estoque', { p_motivo: motivo });
    setBusy(false);
    if (error) return setError('Não foi possível liberar. Escreva o motivo e confira a internet.');
    setMotivo(''); reload();
  };

  return <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) close(); }}><div className="modal">
    <div className="modal-head"><h2>Estoque</h2><button className="icon-btn" onClick={close} aria-label="Fechar"><X /></button></div>
    {aberto ? <p className="hint">Preencha só o que for mudar. Depois da primeira venda, o estoque trava.</p> : <div className="est-travado">
      <Lock size={28} /><b>Estoque travado</b><span>Libera quando o caixa for fechado.</span>
      {rows.map(r => <p key={r.k}>{r.k}: <b>{estoque[r.k]?.q == null ? '—' : amount(r.q)}</b></p>)}
      {owner && <><input placeholder="Motivo da correção" value={motivo} onChange={e => setMotivo(e.target.value)} /><button disabled={busy || motivo.trim().length < 3} onClick={liberar}><Unlock size={16} />Liberar correção</button></>}
    </div>}
    {aberto && rows.map(r => <div className="est-item" key={r.k}>
      <header><b>{r.k}</b><span>{r.sobra > 0 ? `Sobrou ${amount(r.sobra)}` : ''}{r.sobra > 0 && r.q !== 0 ? ' · ' : ''}{r.sobra > 0 && r.q === 0 ? '' : `Tem agora ${amount(r.q)}`}</span></header>
      <div className="est-passo"><button disabled={failed} aria-label={`Menos ${r.k}`} onClick={() => step(r.k, -1)}><Minus /></button><input disabled={failed} inputMode="decimal" aria-label={`Quantidade de ${r.k}`} placeholder="Quantidade nova" value={values[r.k] ?? ''} onChange={e => setValues({ ...values, [r.k]: e.target.value })} /><button disabled={failed} aria-label={`Mais ${r.k}`} onClick={() => step(r.k, 1)}><Plus /></button></div>
      {r.filled && !r.valid && <p className="demo-note">Digite só números.</p>}
      {r.filled && r.valid && r.base !== 0 && <div className={r.choice === undefined ? 'est-escolha falta' : 'est-escolha'}>{r.choice === undefined && <small>Escolha uma opção para salvar:</small>}
        {[true, false].map(s => <button key={String(s)} disabled={failed} aria-pressed={r.choice === s} className={r.choice === s ? 'on' : ''} onClick={() => setSomar({ ...somar, [r.k]: s })}>{s ? `Somar com os ${amount(r.base)}` : `Ficar só com ${amount(r.n)}`}</button>)}
      </div>}
      {r.result !== null && <p className="est-final">Vai ficar: <b>{amount(r.result)}</b></p>}
    </div>)}
    {error && <p className="demo-note" role="alert">{error}</p>}
    {!!log.length && <div className="est-log"><b>Últimos lançamentos</b>{log.map(l => <p key={l.id}><span>{l.descricao}</span><small>{l.autor} · {new Date(l.criado_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</small></p>)}</div>}
    {aberto && <div className="modal-foot"><button className="primary-btn wide" disabled={(!failed && !filled.length) || busy} onClick={save}>{busy ? 'Salvando...' : failed ? 'Tentar de novo' : 'Salvar'}</button></div>}
  </div></div>;
}
