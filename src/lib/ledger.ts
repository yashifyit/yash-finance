import { getDaysInMonth } from 'date-fns';

export function money(amount: number, currency = 'INR') {
  if (typeof document !== 'undefined' && document.documentElement.classList.contains('private-view')) return '••••';
  return new Intl.NumberFormat(typeof document !== 'undefined' && document.documentElement.lang === 'hi' ? 'hi-IN' : undefined, { style: 'currency', currency: currency || 'INR' }).format(amount);
}

export function forecast(spent: number, budget: number, today: Date) {
  if (budget <= 0) return null;
  const days = getDaysInMonth(today);
  return {
    daily: Math.max(0, budget - spent) / (days - today.getDate() + 1),
    projected: spent * days / today.getDate(),
  };
}

export async function allRows<T>(read: (start: number, end: number) =>
  PromiseLike<{ data: T[] | null, error: unknown, count: number | null }>) {
  const rows: T[] = [];
  for (;;) {
    const { data, error, count } = await read(rows.length, rows.length + 499);
    if (error) throw error;
    if (!data || count === null || (!data.length && rows.length < count)) {
      throw new Error('Incomplete transaction history');
    }
    rows.push(...data);
    if (rows.length >= count) return rows;
  }
}
