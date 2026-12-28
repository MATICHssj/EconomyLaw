import { normalizeText } from './ids';
import { INSTITUTIONS, INSTITUTION_MAP, type Institution } from './institutions';
import type { AccountType } from './schemas';

/** Una opción de la lista al agregar cuenta: "BBVA Azul · crédito", "Banorte Nómina · débito"… */
export interface CardOption {
  id: string;
  name: string;
  institution: string;
  type: AccountType;
  /** Otras formas de buscarla (sin acentos). */
  keywords: string;
}

/**
 * Tarjetas de crédito por emisor. Nombres del comparativo oficial de Banxico (datos a junio
 * de 2026) y, las de tienda, de cada cadena. Si falta alguna, se agrega a mano en la app.
 */
const CREDIT_PRODUCTS: Record<string, string[]> = {
  bbva: ['Azul', 'Crea', 'Vive', 'Rayados', 'Afinidad UNAM', 'Oro', 'Platinum', 'Infinite'],
  banamex: ['Clásica', 'Joy', 'Costco', 'The Home Depot', 'Teletón', 'Affinity Card', 'La Comer', 'Explora', 'Descubre', 'LineUp', 'Oro', 'Conquista', 'Platinum'],
  santander: ['LikeU', 'Fiesta Rewards Oro', 'American Express', 'Unique Rewards Gold', 'Unique Rewards Black', 'Aeroméxico Platinum', 'Aeroméxico Infinite'],
  banorte: ['Clásica', 'Selección Nacional', 'Mujer', 'Por Ti', 'One Up', 'Marriott Bonvoy', 'Marriott Bonvoy Inspire', 'United', 'United Universe', 'Platinum', 'Infinite'],
  hsbc: ['Zero', 'Air', 'Viva', '2Now', 'Viva Plus', 'Advance Platinum', 'Premier World Elite'],
  scotiabank: ['IDEAL', 'Scotia Travel Oro', 'Scotia Travel Platinum', 'Singular Signature', 'Singular World Elite'],
  inbursa: ['Clásica', 'Walmart', 'Sam’s Club', 'Óptima', 'Oro', 'Platinum', 'Black American Express'],
  invex: ['Now', 'Volaris 0', 'Volaris', 'Volaris 2.0', 'Walmart', 'Sam’s Club', 'IKEA', 'Despegar Gold', 'Despegar Platinum', 'Voyage', 'Voyage Platinum'],
  banregio: ['Más', 'Win', 'Platinum'],
  afirme: ['Clásica', 'Tigres', 'HEB', 'Platinum'],
  bajio: ['Clásica Internacional', 'Oro Internacional', 'Exclusive+ Infinite'],
  mifel: ['Leones', 'Oro', 'Platino'],
  bancoppel: ['Clásica', 'Oro'],
  plata: ['Garantizada'],
  amex: ['The Gold Card', 'Gold Elite Credit', 'The Platinum Card', 'Aeroméxico'],
  liverpool: ['Departamental', 'Visa'],
  suburbia: ['Departamental', 'Visa'],
  coppel: ['Departamental', 'Coppel Pay Mastercard'],
};

/** Emisores con tarjeta de crédito aunque aquí no haya una lista de productos. */
const MORE_CREDIT = ['azteca', 'hey', 'nu', 'mercadopago', 'klar', 'uala', 'revolut', 'stori', 'rappicard', 'didicard', 'vexi', 'palacio', 'sears', 'sanborns', 'ca', 'chapur', 'lamarina'];
/** Solo dan crédito: no salen en débito. */
const NO_DEBIT = new Set(['amex', 'stori', 'rappicard', 'didicard', 'vexi', 'invex']);

const DEBIT_EXTRA: Record<string, string[]> = {
  bbva: ['Libretón Básico'],
  bancodelbienestar: ['Beca', 'Pensión o apoyo'],
};

function option(i: Institution, name: string, type: AccountType, extra = ''): CardOption {
  const word = { credit: 'credito tdc', debit: 'debito tdd', voucher: 'vales despensa', wallet: 'monedero app', investment: 'inversion', cash: '', savings: '', loan: '' }[type];
  return {
    id: normalizeText(`${type} ${i.id} ${name}`).replace(/[^a-z0-9]+/g, '-'),
    name,
    institution: i.id,
    type,
    keywords: normalizeText(`${name} ${i.name} ${i.aliases.join(' ')} ${word} ${extra}`),
  };
}

function build(): CardOption[] {
  const out: CardOption[] = [];
  for (const i of INSTITUTIONS) {
    const short = i.name.replace(/ \(.*\)$/, '');
    if (CREDIT_PRODUCTS[i.id] || MORE_CREDIT.includes(i.id)) {
      out.push(option(i, `${short} Crédito`, 'credit', 'otra'));
      for (const p of CREDIT_PRODUCTS[i.id] ?? []) {
        // "Scotia Travel Oro" y "Coppel Pay" ya traen el nombre del banco.
        const own = p.startsWith(short) || p.startsWith('Scotia');
        const name = i.id === 'amex' ? `Amex ${p.replace(/^The /, '')}` : own ? p : `${short} ${p}`;
        out.push(option(i, name, 'credit', p.replace(/[’']/g, '')));
      }
    }
    if ((i.kind === 'bank' || i.kind === 'fintech') && i.defaultType !== 'investment' && !NO_DEBIT.has(i.id)) {
      const debit = short.startsWith('DiDi') ? short : `${short} Débito`;
      out.push(option(i, debit, 'debit', 'cuenta'));
      if (i.kind === 'bank' && i.id !== 'bancodelbienestar') out.push(option(i, `${short} Nómina`, 'debit', 'sueldo'));
      for (const p of DEBIT_EXTRA[i.id] ?? []) out.push(option(i, `${short} ${p}`, 'debit', 'cuenta'));
    }
    if (i.kind === 'wallet' || i.kind === 'voucher' || i.defaultType === 'investment') out.push(option(i, i.name, i.defaultType));
  }
  return out;
}

export const CARD_CATALOG: CardOption[] = build();

/** Las que salen primero, antes de buscar. */
const POPULAR = ['nu', 'bbva', 'banamex', 'santander', 'banorte', 'mercadopago', 'hsbc', 'liverpool', 'bancoppel', 'plata', 'stori', 'klar', 'uala', 'azteca', 'hey', 'scotiabank', 'inbursa', 'amex', 'bancodelbienestar'];
const rank = (id: string) => (POPULAR.includes(id) ? POPULAR.indexOf(id) : POPULAR.length);

/**
 * Busca por banco, nombre o tipo, sin acentos y en cualquier orden ("azul bbva", "costco").
 * Sin texto, salen todas las de esos tipos: primero los bancos más comunes.
 */
export function searchCards(query: string, types?: AccountType[]): CardOption[] {
  const words = normalizeText(query).split(/\s+/).filter(Boolean);
  const pool = CARD_CATALOG.filter((c) => !types || types.includes(c.type));
  const score = (c: CardOption) => {
    const parts = c.keywords.split(' ');
    let total = 0;
    for (const w of words) {
      if (parts.includes(w)) total += 2;
      else if (parts.some((p) => p.startsWith(w))) total += 1;
      else return -1;
    }
    return total;
  };
  return pool
    .map((c, i) => ({ c, i, s: score(c) }))
    .filter((x) => x.s >= 0)
    .sort((a, b) => b.s - a.s || rank(a.c.institution) - rank(b.c.institution) || a.i - b.i)
    .map((x) => x.c);
}

export const institutionName = (id: string | undefined): string => (id && INSTITUTION_MAP[id]?.name) || '';
