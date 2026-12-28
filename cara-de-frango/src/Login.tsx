import { useState } from 'react';
import { supabase } from './db';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const enter = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError('');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) setError('Não foi possível entrar. Confira e-mail, senha e internet.');
    setBusy(false);
  };
  return <div className="login"><form className="modal" onSubmit={enter}>
    <h2>Cara de Frango</h2>
    <label>E-mail<input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} /></label>
    <label>Senha<input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></label>
    {error && <p className="demo-note">{error}</p>}
    <button className="primary-btn wide" disabled={busy}>{busy ? 'Entrando...' : 'Entrar'}</button>
  </form></div>;
}
