import { createClient } from 'npm:@supabase/supabase-js@2';

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Content-Type': 'application/json'
};
const reply = (body: unknown) => new Response(JSON.stringify(body), { headers });

// A chave secreta fica só no servidor do Supabase.
const keys = Deno.env.get('SUPABASE_SECRET_KEYS');
const db = createClient(Deno.env.get('SUPABASE_URL')!,
  (keys && JSON.parse(keys).default) || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  try {
    const token = req.headers.get('Authorization')?.replace('Bearer ', '') ?? '';
    const { data: { user } } = await db.auth.getUser(token);
    if (!user) return reply({ error: 'Entre novamente.' });
    const { data: me } = await db.from('equipe').select('admin').eq('user_id', user.id).maybeSingle();
    if (!me?.admin) return reply({ error: 'Sem permissão.' });

    const { action, id, nome, email, senha, dono } = await req.json();
    if (action === 'create') {
      if (!nome?.trim() || !email?.trim() || (senha?.length ?? 0) < 8)
        return reply({ error: 'Informe nome, e-mail e senha com 8 caracteres ou mais.' });
      const { data, error } = await db.auth.admin.createUser({ email: email.trim(), password: senha, email_confirm: true });
      if (error) return reply({ error: 'Não foi possível criar. O e-mail já existe ou a senha é fraca.' });
      const saved = await db.from('equipe').insert({ user_id: data.user.id, nome: nome.trim(), dono: dono === true });
      if (saved.error) {
        await db.auth.admin.deleteUser(data.user.id);
        return reply({ error: 'Não foi possível liberar o acesso.' });
      }
    } else if (action === 'role' || action === 'remove') {
      const { data: target } = await db.from('equipe').select('admin').eq('user_id', id).maybeSingle();
      if (!target || target.admin) return reply({ error: 'Esse acesso não pode ser alterado.' });
      const { error } = action === 'remove'
        ? await db.auth.admin.deleteUser(id)
        : await db.from('equipe').update({ dono: dono === true }).eq('user_id', id);
      if (error) return reply({ error: 'Não foi possível salvar.' });
    }

    const [team, users] = await Promise.all([
      db.from('equipe').select('user_id,nome,dono,admin').order('nome'),
      db.auth.admin.listUsers({ perPage: 200 })
    ]);
    if (team.error || users.error) return reply({ error: 'Não foi possível listar.' });
    return reply({ team: team.data.map(m => ({ ...m, email: users.data.users.find(u => u.id === m.user_id)?.email ?? '' })) });
  } catch {
    return reply({ error: 'Erro inesperado.' });
  }
});
