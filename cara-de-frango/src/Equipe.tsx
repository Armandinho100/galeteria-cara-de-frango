import { useEffect, useState } from 'react';
import { UserPlus, Trash2, Crown, Store } from 'lucide-react';
import { supabase } from './db';

type Member = { user_id: string; nome: string; email: string; dono: boolean; admin: boolean };
const empty = { nome: '', email: '', senha: '', dono: false };

export default function Equipe() {
  const [team, setTeam] = useState<Member[]>([]);
  const [form, setForm] = useState(empty);
  const [msg, setMsg] = useState('Carregando...');
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState('');

  const call = async (body: Record<string, unknown>, ok = '') => {
    setBusy(true);
    const { data, error } = await supabase.functions.invoke('equipe', { body });
    setBusy(false);
    if (error || data?.error) { setMsg(data?.error ?? 'Não foi possível acessar a função "equipe".'); return false; }
    setTeam(data.team); setMsg(ok); return true;
  };
  useEffect(() => { call({ action: 'list' }); }, []);
  const create = async () => { if (await call({ action: 'create', ...form }, 'Login criado!')) setForm(empty); };

  return <>
    {msg && <p className="closed-note" role="status">{msg}</p>}
    {team.map(m => <div className="membro" key={m.user_id}>
      <span className="avatar">{m.dono ? <Crown size={18} /> : <Store size={18} />}</span>
      <span><b>{m.nome || 'Sem nome'}</b><small>{m.email} · {m.admin ? 'Administrador' : m.dono ? 'Dono' : 'Balconista'}</small></span>
      {!m.admin && <div>
        <button disabled={busy} onClick={() => call({ action: 'role', id: m.user_id, dono: !m.dono }, 'Função alterada.')}>{m.dono ? 'Tornar balconista' : 'Tornar dono'}</button>
        <button className="tirar" disabled={busy} onClick={() => removing === m.user_id ? call({ action: 'remove', id: m.user_id }, 'Acesso removido.') : setRemoving(m.user_id)}><Trash2 size={15} />{removing === m.user_id ? 'Confirmar' : 'Remover'}</button>
      </div>}
    </div>)}
    <div className="novo">
      <b>Novo login</b>
      <input placeholder="Nome" value={form.nome} onChange={e => setForm({ ...form, nome: e.target.value })} />
      <input type="email" autoComplete="off" placeholder="E-mail" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
      <input type="password" autoComplete="new-password" placeholder="Senha (mínimo 8)" value={form.senha} onChange={e => setForm({ ...form, senha: e.target.value })} />
      <div className="segmented">{[false, true].map(d => <button key={String(d)} className={form.dono === d ? 'escolhido' : ''} aria-pressed={form.dono === d} onClick={() => setForm({ ...form, dono: d })}>{d ? 'Dono' : 'Balconista'}</button>)}</div>
      <button className="primary-btn" disabled={busy} onClick={create}><UserPlus size={18} /> Criar login</button>
    </div>
  </>;
}
