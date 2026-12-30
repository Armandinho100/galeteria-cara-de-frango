import { createClient } from '@supabase/supabase-js';

// A chave publishable é pública. NUNCA coloque aqui uma chave sb_secret_.
export const supabase = createClient(
  'https://pbcmtimbaxpyyqltcfeb.supabase.co',
  'sb_publishable_6LvZ0udaqDS62pJxWjEwkg_YW_vxMwV'
);

export const COLUMNS = 'id,numero,cliente,modalidade,observacao,itens,taxa,total,status,pagamento,pago_em,criado_em,telefone,vendedor,recebido_por,numero_dia,caixa_dia';

export const toOrder = (r: any) => ({
  id: r.id as string, number: Number(r.numero_dia ?? r.numero), closed: !!r.caixa_dia, customer: r.cliente as string, type: r.modalidade as string,
  note: r.observacao as string, phone: (r.telefone ?? '') as string, seller: (r.vendedor ?? '') as string, cashier: (r.recebido_por ?? '') as string, items: r.itens as { name: string; qty: number; price: number }[],
  fee: Number(r.taxa), total: Number(r.total), status: r.status as 'Preparando' | 'Pronto' | 'Entregue',
  payment: (r.pagamento ?? undefined) as 'Dinheiro' | 'Pix' | 'Cartão' | undefined,
  paidAt: (r.pago_em ?? undefined) as string | undefined, createdAt: r.criado_em as string
});
export type Order = ReturnType<typeof toOrder>;

// Data local no formato AAAA-MM-DD.
export const dateKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const range = (key: string) => {
  const start = new Date(key + 'T00:00:00');
  const end = new Date(start); end.setDate(end.getDate() + 1);
  return [start.toISOString(), end.toISOString()];
};
export const money = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

// Busca a tabela inteira em blocos, pois o Supabase limita cada resposta.
export async function fetchAll(query: () => any) {
  const rows: any[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await query().range(from, from + 999);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}
