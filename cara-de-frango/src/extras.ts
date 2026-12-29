import { money, Order } from './db';

let audio: AudioContext | undefined;
// O navegador só libera som depois de um toque na tela.
window.addEventListener('pointerdown', () => { audio ??= new AudioContext(); audio.resume(); });
export function beep() {
  if (!audio) return;
  [0, 0.25].forEach(t => {
    const osc = audio!.createOscillator(), gain = audio!.createGain(), at = audio!.currentTime + t;
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.3, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.2);
    osc.connect(gain).connect(audio!.destination);
    osc.start(at); osc.stop(at + 0.2);
  });
}

export function imprimirComanda(o: Order) {
  document.getElementById('recibo')?.remove();
  const el = document.createElement('pre');
  el.id = 'recibo';
  el.textContent = [
    'GALETERIA CARA DE FRANGO', `PEDIDO #${o.number}`, new Date(o.createdAt).toLocaleString('pt-BR'),
    `${o.customer} - ${o.type}`, o.phone, '--------------------------',
    ...o.items.map(i => `${i.qty}x ${i.name}`), '--------------------------',
    o.note && `Obs.: ${o.note}`, o.seller && `Atendente: ${o.seller}`, `Total: ${money(o.total)}`
  ].filter(Boolean).join('\n');
  document.body.appendChild(el);
  window.print();
}

export function avisarPronto(o: Order) {
  let phone = o.phone.replace(/\D/g, '');
  if (phone.length <= 11) phone = '55' + phone;
  const text = `Olá, ${o.customer}! Seu pedido #${o.number} na Galeteria Cara de Frango está pronto.`;
  window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
}
