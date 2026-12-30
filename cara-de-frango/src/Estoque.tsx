import { useRef, useState } from 'react';
import { X } from 'lucide-react';
import { supabase } from './db';

export const ITEMS = ['Galeto', 'Peixe', 'Farofa'] as const;
export type Item = (typeof ITEMS)[number];
export type Estoque = Partial<Record<Item, { q: number | null; sobra: number }>>;
export const amount = (v: number) => v.toLocaleString('pt-BR');

export default function EstoqueModal({ estoque, close, done }: { estoque: Estoque; close: () => void; done: (msg: string) => void }) {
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
    if ((!sent.current && !ready) || lock.current) return;
    lock.current = true; setBusy(true); setError('');
    const p = sent.current ??= Object.fromEntries(filled.map(r => [r.k, { valor: r.n, somar: r.choice }]));
    const { error } = await supabase.rpc('lancar_estoque', { p_id: id.current, p });
    lock.current = false; setBusy(false);
    if (error) { setFailed(true); return setError('Sem resposta do banco. Toque em Tentar de novo, ou feche e confira os números antes de lançar outra vez.'); }
    done('Estoque atualizado');
  };

  return <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) close(); }}><div className="modal">
    <div className="modal-head"><h2>Estoque</h2><button className="icon-btn" onClick={close} aria-label="Fechar"><X /></button></div>
    <p className="hint">Preencha só o que for mudar.</p>
    {rows.map(r => <div className="est-item" key={r.k}>
      <header><b>{r.k}</b><span>{r.sobra > 0 ? `Sobrou ${amount(r.sobra)}` : ''}{r.sobra > 0 && r.q !== 0 ? ' · ' : ''}{r.sobra > 0 && r.q === 0 ? '' : `Tem agora ${amount(r.q)}`}</span></header>
      <input disabled={failed} inputMode="decimal" aria-label={`Quantidade de ${r.k}`} placeholder="Quantidade nova" value={values[r.k] ?? ''} onChange={e => setValues({ ...values, [r.k]: e.target.value })} />
      {r.filled && !r.valid && <p className="demo-note">Digite só números.</p>}
      {r.filled && r.valid && r.base !== 0 && <div className="est-escolha">
        {[true, false].map(s => <button key={String(s)} disabled={failed} aria-pressed={r.choice === s} className={r.choice === s ? 'on' : ''} onClick={() => setSomar({ ...somar, [r.k]: s })}>{s ? `Somar com os ${amount(r.base)}` : `Ficar só com ${amount(r.n)}`}</button>)}
      </div>}
      {r.result !== null && <p className="est-final">Vai ficar: <b>{amount(r.result)}</b></p>}
    </div>)}
    {error && <p className="demo-note" role="alert">{error}</p>}
    <div className="modal-foot"><button className="primary-btn wide" disabled={(!failed && !ready) || busy} onClick={save}>{busy ? 'Salvando...' : failed ? 'Tentar de novo' : 'Salvar'}</button></div>
  </div></div>;
}
