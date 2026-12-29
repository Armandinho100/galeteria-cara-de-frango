import { FileText, MessageCircle } from 'lucide-react';
import { money } from './db';

type Resumo = { total: number; dinheiro: number; pix: number; cartao: number; taxas: number; pedidos: number; itens: { name: string; qty: number }[] };

export default function Compartilhar({ titulo, r }: { titulo: string; r: Resumo }) {
  const text = [
    'Galeteria Cara de Frango', titulo, '',
    `Total: ${money(r.total)}`, `Dinheiro: ${money(r.dinheiro)}`, `Pix: ${money(r.pix)}`, `Cartão: ${money(r.cartao)}`,
    `Taxas de entrega: ${money(r.taxas)}`, `Pedidos pagos: ${r.pedidos}`, '',
    ...r.itens.map(i => `${i.qty}x ${i.name}`)
  ].join('\n');
  const pdf = () => {
    document.getElementById('recibo')?.remove();
    const el = document.createElement('pre');
    el.id = 'recibo'; el.textContent = text;
    document.body.appendChild(el);
    window.print();
  };
  return <div className="compartilhar">
    <button onClick={pdf}><FileText size={18} />PDF</button>
    <button onClick={() => window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener')}><MessageCircle size={18} />WhatsApp</button>
  </div>;
}
