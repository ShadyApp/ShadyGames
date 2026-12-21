import { getText } from './util.js';

/**
 * Taux de change du jour publiés par la Banque centrale européenne (gratuit, sans clé).
 * Base EUR : rates.USD = combien de dollars pour 1 euro.
 */
const FALLBACK = { EUR: 1, USD: 1.08, GBP: 0.85, CHF: 0.95, CAD: 1.47, JPY: 160 };
let rates = { ...FALLBACK };
let updatedAt = null;

export async function refreshRates() {
  const xml = await getText('https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml');
  const next = { EUR: 1 };
  for (const m of xml.matchAll(/currency=['"]([A-Z]{3})['"]\s+rate=['"]([\d.]+)['"]/g)) next[m[1]] = parseFloat(m[2]);
  if (!next.USD) throw new Error('Taux BCE introuvables');
  rates = next;
  updatedAt = new Date().toISOString();
}

/** Convertit un montant d'une devise vers une autre. Devise inconnue : montant inchangé. */
export function convert(amount, from, to) {
  if (!amount) return 0;
  from = (from || 'USD').toUpperCase();
  to = (to || 'EUR').toUpperCase();
  if (from === to) return amount;
  const a = rates[from];
  const b = rates[to];
  if (!a || !b) return amount;
  return (amount / a) * b;
}

export const ratesInfo = () => ({ updatedAt, usd: rates.USD });
