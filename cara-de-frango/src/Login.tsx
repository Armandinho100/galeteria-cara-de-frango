import { useState } from 'react';
import { Mail, Lock, Eye, EyeOff, LogIn, LoaderCircle } from 'lucide-react';
import { supabase } from './db';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const enter = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError('');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) setError('Não foi possível entrar. Confira e-mail, senha e internet.');
    setBusy(false);
  };
  return <main className="login" aria-label="Entrar na Galeteria Cara de Frango">
    <form className="login-card" onSubmit={enter}>
      <label className="neu-field"><Mail size={20} /><input type="email" autoComplete="username" required placeholder=" " value={email} onChange={e => setEmail(e.target.value)} /><span>Seu e-mail</span></label>
      <label className="neu-field"><Lock size={20} /><input type={show ? 'text' : 'password'} autoComplete="current-password" required placeholder=" " value={password} onChange={e => setPassword(e.target.value)} /><span>Sua senha</span>
        <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Esconder senha' : 'Mostrar senha'}>{show ? <EyeOff size={20} /> : <Eye size={20} />}</button></label>
      {error && <p className="demo-note" role="alert">{error}</p>}
      <button className="neu-btn" disabled={busy}>{busy ? <LoaderCircle size={20} className="gira" /> : <LogIn size={20} />}{busy ? 'Entrando...' : 'Entrar'}</button>
    </form>
  </main>;
}
