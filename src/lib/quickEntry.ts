import { format, isValid, parse, subDays } from 'date-fns';

export function quickEntry(input: string, today: Date) {
  const expense = /\b(spent|paid|debited|purchased)\b/i.test(input);
  const income = /\b(got|received|credited|earned)\b/i.test(input);
  if (expense === income || input.includes('?')) return null;
  const payment = input.split(/\b(?:available |avl[.]? )?bal(?:ance)?\b/i)[0];
  const amounts = [...payment.matchAll(/(?:₹|INR|Rs\.?|spent|paid|got|received|earned)\s*([\d,]+(?:\.\d{1,2})?)(?![.\d])/gi)];
  if (amounts.length !== 1) return null;
  const amount = Number(amounts[0][1].replace(/,/g, ''));
  if (!amount || amount >= 10000000) return null;
  const explicit = payment.match(/\b(?:\d{4}-\d{2}-\d{2}|\d{2}[-/]\d{2}[-/]\d{4})\b/)?.[0];
  let date = /yesterday/i.test(payment) ? subDays(today, 1) : today;
  if (explicit) {
    const pattern = explicit.includes('/') ? 'dd/MM/yyyy' : explicit[4] === '-' ? 'yyyy-MM-dd' : 'dd-MM-yyyy';
    date = parse(explicit, pattern, today);
    if (!isValid(date)) return null;
  }
  const merchant = payment.match(/\b(?:at|to|from)\s+([\p{L}][\p{L}\d .&'-]*?)(?=\s+(?:on|yesterday|via|ref|upi)\b|[,;]|$)/iu)?.[1]?.trim();
  return {
    amount, type: expense ? 'expense' as const : 'income' as const,
    date: format(date, 'yyyy-MM-dd'),
    merchant: merchant || '',
    note: /debited|credited/i.test(input) ? '' : payment.replace(amounts[0][0], '').replace(/\byesterday\b/i, '').trim(),
  };
}
