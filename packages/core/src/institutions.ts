import type { AccountType } from './schemas';

export interface Institution {
  id: string;
  name: string;
  /** Formas en que la gente lo escribe (sin acentos, minúsculas). */
  aliases: string[];
  color: string;
  /** Tipo de cuenta más común con esa institución. */
  defaultType: AccountType;
  kind: 'bank' | 'fintech' | 'wallet' | 'voucher' | 'cash' | 'retail';
}

/** Bancos, fintechs y monederos más usados en México. */
export const INSTITUTIONS: Institution[] = [
  { id: 'cash', name: 'Efectivo', aliases: ['efectivo', 'cash', 'cartera', 'billetera'], color: '#16a34a', defaultType: 'cash', kind: 'cash' },
  { id: 'bbva', name: 'BBVA', aliases: ['bbva', 'bancomer', 'bbva bancomer'], color: '#072146', defaultType: 'debit', kind: 'bank' },
  { id: 'banamex', name: 'Banamex', aliases: ['banamex', 'citibanamex', 'citi'], color: '#056dae', defaultType: 'debit', kind: 'bank' },
  { id: 'santander', name: 'Santander', aliases: ['santander'], color: '#ec0000', defaultType: 'debit', kind: 'bank' },
  { id: 'banorte', name: 'Banorte', aliases: ['banorte'], color: '#eb0029', defaultType: 'debit', kind: 'bank' },
  { id: 'hsbc', name: 'HSBC', aliases: ['hsbc'], color: '#db0011', defaultType: 'debit', kind: 'bank' },
  { id: 'scotiabank', name: 'Scotiabank', aliases: ['scotiabank', 'scotia'], color: '#ec111a', defaultType: 'debit', kind: 'bank' },
  { id: 'inbursa', name: 'Inbursa', aliases: ['inbursa'], color: '#003b71', defaultType: 'debit', kind: 'bank' },
  { id: 'azteca', name: 'Banco Azteca', aliases: ['azteca', 'banco azteca', 'elektra'], color: '#0d7a3b', defaultType: 'debit', kind: 'bank' },
  { id: 'bancoppel', name: 'BanCoppel', aliases: ['bancoppel'], color: '#ffd200', defaultType: 'debit', kind: 'bank' },
  { id: 'afirme', name: 'Afirme', aliases: ['afirme'], color: '#00a14b', defaultType: 'debit', kind: 'bank' },
  { id: 'banregio', name: 'Banregio', aliases: ['banregio'], color: '#ff6b00', defaultType: 'debit', kind: 'bank' },
  { id: 'bancodelbienestar', name: 'Banco del Bienestar', aliases: ['bienestar', 'banco del bienestar'], color: '#9d2449', defaultType: 'debit', kind: 'bank' },
  { id: 'hey', name: 'Hey Banco', aliases: ['hey', 'hey banco'], color: '#111111', defaultType: 'debit', kind: 'fintech' },
  { id: 'nu', name: 'Nu', aliases: ['nu', 'nubank', 'nu mexico', 'tarjeta nu', 'la morada'], color: '#820ad1', defaultType: 'credit', kind: 'fintech' },
  { id: 'mercadopago', name: 'Mercado Pago', aliases: ['mercado pago', 'mercadopago', 'mp'], color: '#00b1ea', defaultType: 'wallet', kind: 'wallet' },
  { id: 'spin', name: 'Spin by OXXO', aliases: ['spin', 'spin by oxxo', 'spin oxxo'], color: '#e4002b', defaultType: 'wallet', kind: 'wallet' },
  { id: 'klar', name: 'Klar', aliases: ['klar'], color: '#1f1f1f', defaultType: 'debit', kind: 'fintech' },
  { id: 'stori', name: 'Stori', aliases: ['stori'], color: '#00b0a6', defaultType: 'credit', kind: 'fintech' },
  { id: 'rappicard', name: 'RappiCard', aliases: ['rappicard', 'rappi card'], color: '#ff441f', defaultType: 'credit', kind: 'fintech' },
  { id: 'didicard', name: 'DiDi Card', aliases: ['didi card', 'didicard'], color: '#fc4c02', defaultType: 'credit', kind: 'fintech' },
  { id: 'plata', name: 'Plata', aliases: ['plata card', 'tarjeta plata', 'banco plata'], color: '#999999', defaultType: 'credit', kind: 'fintech' },
  { id: 'vexi', name: 'Vexi', aliases: ['vexi'], color: '#ff6a13', defaultType: 'credit', kind: 'fintech' },
  { id: 'cetesdirecto', name: 'Cetesdirecto', aliases: ['cetesdirecto', 'cetes directo'], color: '#1f4e79', defaultType: 'investment', kind: 'fintech' },
  { id: 'gbm', name: 'GBM', aliases: ['gbm', 'gbm+'], color: '#00205b', defaultType: 'investment', kind: 'fintech' },
  { id: 'paypal', name: 'PayPal', aliases: ['paypal'], color: '#003087', defaultType: 'wallet', kind: 'wallet' },
  { id: 'edenred', name: 'Vales Edenred', aliases: ['edenred', 'vales', 'vales de despensa', 'ticket car'], color: '#e4032e', defaultType: 'voucher', kind: 'voucher' },
  { id: 'sivale', name: 'Sí Vale', aliases: ['si vale', 'sivale'], color: '#e30613', defaultType: 'voucher', kind: 'voucher' },
  { id: 'coppel', name: 'Coppel', aliases: ['coppel', 'credito coppel'], color: '#0058a3', defaultType: 'credit', kind: 'retail' },
  { id: 'palacio', name: 'El Palacio de Hierro', aliases: ['palacio', 'palacio de hierro'], color: '#000000', defaultType: 'credit', kind: 'retail' },
  { id: 'suburbia', name: 'Suburbia', aliases: ['suburbia'], color: '#e6007e', defaultType: 'credit', kind: 'retail' },
  { id: 'liverpool', name: 'Liverpool', aliases: ['liverpool'], color: '#e10098', defaultType: 'credit', kind: 'retail' },
  { id: 'amex', name: 'American Express', aliases: ['amex', 'american express'], color: '#2e77bb', defaultType: 'credit', kind: 'bank' },
  { id: 'invex', name: 'INVEX', aliases: ['invex'], color: '#c8102e', defaultType: 'credit', kind: 'bank' },
  { id: 'bajio', name: 'BanBajío', aliases: ['banbajio', 'bajio', 'banco del bajio'], color: '#5b2d8e', defaultType: 'debit', kind: 'bank' },
  { id: 'mifel', name: 'Mifel', aliases: ['mifel'], color: '#1b365d', defaultType: 'debit', kind: 'bank' },
  { id: 'multiva', name: 'Multiva', aliases: ['multiva'], color: '#7a1f3d', defaultType: 'debit', kind: 'bank' },
  { id: 'bancrea', name: 'Bancrea', aliases: ['bancrea'], color: '#00857c', defaultType: 'debit', kind: 'bank' },
  { id: 'bansi', name: 'Bansí', aliases: ['bansi'], color: '#1c4587', defaultType: 'debit', kind: 'bank' },
  { id: 'vepormas', name: 'Ve por Más (BX+)', aliases: ['ve por mas', 'bx+'], color: '#6aa84f', defaultType: 'debit', kind: 'bank' },
  { id: 'compartamos', name: 'Compartamos', aliases: ['compartamos banco', 'banco compartamos'], color: '#e6007e', defaultType: 'debit', kind: 'bank' },
  { id: 'consubanco', name: 'Consubanco', aliases: ['consubanco'], color: '#0072bc', defaultType: 'debit', kind: 'bank' },
  { id: 'banjercito', name: 'Banjército', aliases: ['banjercito'], color: '#1f5c3a', defaultType: 'debit', kind: 'bank' },
  { id: 'monex', name: 'Monex', aliases: ['monex'], color: '#002d72', defaultType: 'debit', kind: 'bank' },
  { id: 'actinver', name: 'Actinver', aliases: ['actinver'], color: '#0b2545', defaultType: 'investment', kind: 'bank' },
  { id: 'kapital', name: 'Kapital Bank', aliases: ['kapital', 'kapital bank'], color: '#1a1a1a', defaultType: 'debit', kind: 'bank' },
  { id: 'intercam', name: 'Intercam', aliases: ['intercam'], color: '#00573f', defaultType: 'debit', kind: 'bank' },
  { id: 'bankaool', name: 'Bankaool', aliases: ['bankaool'], color: '#5a2a82', defaultType: 'debit', kind: 'bank' },
  { id: 'donde', name: 'Fundación Dondé Banco', aliases: ['donde banco', 'banco donde'], color: '#d71920', defaultType: 'debit', kind: 'bank' },
  { id: 'openbank', name: 'Openbank', aliases: ['openbank'], color: '#d4003c', defaultType: 'debit', kind: 'fintech' },
  { id: 'uala', name: 'Ualá', aliases: ['uala'], color: '#3564fd', defaultType: 'debit', kind: 'fintech' },
  { id: 'revolut', name: 'Revolut', aliases: ['revolut'], color: '#191c1f', defaultType: 'debit', kind: 'fintech' },
  { id: 'didi', name: 'DiDi Cuenta', aliases: ['didi cuenta'], color: '#fc4c02', defaultType: 'debit', kind: 'fintech' },
  { id: 'albo', name: 'albo', aliases: ['albo'], color: '#0b1f3a', defaultType: 'debit', kind: 'fintech' },
  { id: 'cuenca', name: 'Cuenca', aliases: ['tarjeta cuenca', 'cuenta cuenca'], color: '#3f3d9e', defaultType: 'debit', kind: 'fintech' },
  { id: 'fondeadora', name: 'Fondeadora', aliases: ['fondeadora'], color: '#4b2e83', defaultType: 'debit', kind: 'fintech' },
  { id: 'clip', name: 'Clip', aliases: ['tarjeta clip', 'cuenta clip'], color: '#fc4c02', defaultType: 'debit', kind: 'fintech' },
  { id: 'cashi', name: 'Cashi', aliases: ['cashi'], color: '#0071ce', defaultType: 'wallet', kind: 'wallet' },
  { id: 'cajapopular', name: 'Caja Popular Mexicana', aliases: ['caja popular', 'caja popular mexicana'], color: '#00843d', defaultType: 'debit', kind: 'bank' },
  { id: 'libertad', name: 'Libertad', aliases: ['libertad servicios financieros'], color: '#f58220', defaultType: 'debit', kind: 'bank' },
  { id: 'kuspit', name: 'Kuspit', aliases: ['kuspit'], color: '#f36f21', defaultType: 'investment', kind: 'fintech' },
  { id: 'sears', name: 'Sears', aliases: ['sears'], color: '#0b3d91', defaultType: 'credit', kind: 'retail' },
  { id: 'sanborns', name: 'Sanborns', aliases: ['sanborns'], color: '#c8102e', defaultType: 'credit', kind: 'retail' },
  { id: 'ca', name: 'C&A (Bradescard)', aliases: ['bradescard'], color: '#0033a0', defaultType: 'credit', kind: 'retail' },
  { id: 'chapur', name: 'Gran Chapur', aliases: ['chapur', 'gran chapur'], color: '#8a1538', defaultType: 'credit', kind: 'retail' },
  { id: 'lamarina', name: 'La Marina', aliases: ['la marina'], color: '#003f87', defaultType: 'credit', kind: 'retail' },
  { id: 'pluxee', name: 'Pluxee (antes Sodexo)', aliases: ['pluxee', 'sodexo'], color: '#221c46', defaultType: 'voucher', kind: 'voucher' },
];

export const INSTITUTION_MAP: Record<string, Institution> = Object.fromEntries(INSTITUTIONS.map((i) => [i.id, i]));

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  cash: 'Efectivo',
  debit: 'Débito',
  credit: 'Tarjeta de crédito',
  savings: 'Ahorro',
  investment: 'Inversión',
  wallet: 'Monedero digital',
  voucher: 'Vales',
  loan: 'Crédito / préstamo',
};

export const ACCOUNT_TYPE_ICONS: Record<AccountType, string> = {
  cash: '💵',
  debit: '💳',
  credit: '💳',
  savings: '🐷',
  investment: '📈',
  wallet: '📱',
  voucher: '🎟️',
  loan: '🏦',
};

/** Cuentas de pasivo (su saldo representa lo que debes). */
export const LIABILITY_TYPES = new Set<AccountType>(['credit', 'loan']);
/** Cuentas de dinero disponible para gastar. */
export const LIQUID_TYPES = new Set<AccountType>(['cash', 'debit', 'wallet', 'voucher']);
