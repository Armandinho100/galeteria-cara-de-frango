// Ícones preenchidos do menu. A cor vem do texto (currentColor).
const base = (d: React.ReactNode) => ({ size = 24 }: { size?: number | string }) =>
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" clipRule="evenodd" aria-hidden="true">{d}</svg>;

// Comanda
export const IconePedidos = base(<path d="M9 2h6a1.5 1.5 0 0 1 1.5 1.500V4H18a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h1.500v-.500A1.500 1.500 0 0 1 9 2Zm.500 2v1.500h5V4h-5ZM8 9.500a1 1 0 0 0 0 2h8a1 1 0 1 0 0-2H8Zm0 4a1 1 0 0 0 0 2h8a1 1 0 1 0 0-2H8Zm0 4a1 1 0 0 0 0 2h4a1 1 0 1 0 0-2H8Z" />);
// Carteira
export const IconeCaixa = base(<path d="M5 3h11a2 2 0 0 1 2 2v1h.500A3.500 3.500 0 0 1 22 9.500v8a3.500 3.500 0 0 1-3.500 3.500h-13A3.500 3.500 0 0 1 2 17.500V6a3 3 0 0 1 3-3Zm0 2a1 1 0 0 0 0 2h11V5H5Zm12 6.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z" />);
// Relógio
export const IconeHistorico = base(<path d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm0 4a1.200 1.200 0 0 0-1.200 1.200V12c0 .300.100.600.400.800l3 3a1.200 1.200 0 0 0 1.700-1.700l-2.700-2.600V7.200A1.200 1.200 0 0 0 12 6Z" />);
// Barras
export const IconeRelatorio = base(<><rect x="3" y="12" width="5" height="9" rx="1.800" /><rect x="9.500" y="3" width="5" height="18" rx="1.800" /><rect x="16" y="8" width="5" height="13" rx="1.800" /></>);
// Engrenagem
export const IconeAjustes = base(<path d="M10.300 2h3.400l.500 2.600 1.600.700 2.200-1.500 2.400 2.400-1.500 2.200.700 1.600 2.600.500v3.400l-2.600.500-.700 1.600 1.500 2.200-2.400 2.400-2.200-1.500-1.600.700-.500 2.700h-3.400l-.500-2.700-1.600-.700-2.200 1.500-2.400-2.400 1.500-2.200-.700-1.600-2.600-.500v-3.400l2.600-.500.700-1.600-1.500-2.200 2.400-2.400 2.200 1.500 1.600-.700.500-2.600ZM12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7Z" />);
