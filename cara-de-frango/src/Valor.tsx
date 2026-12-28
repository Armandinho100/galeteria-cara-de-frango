import { money } from './db';

// Preço com os números girando. Gira sempre que a tela é aberta ou o valor muda.
export default function Valor({ v }: { v: number }) {
  const text = money(v);
  return <i className="valor" role="img" aria-label={text}>{[...text].map((c, n) =>
    /\d/.test(c)
      ? <i key={`${n}-${c}`} className="roda" aria-hidden="true"><i style={{ '--fim': `-${10 + Number(c)}em`, animationDelay: `${n * 40}ms` } as React.CSSProperties}>{'01234567890123456789'.split('').map((d, k) => <i key={k}>{d}</i>)}</i></i>
      : <i key={n} aria-hidden="true">{c}</i>
  )}</i>;
}
