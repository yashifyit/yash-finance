import { isMatch } from 'date-fns';

export const fields = ['Date', 'Debit', 'Credit', 'Amount', 'Type', 'Note', 'Category', 'Merchant', 'Tags'] as const;
export type Mapping = Partial<Record<typeof fields[number], string>>;

export function parseRow(row: Record<string, string>, mapping: Mapping) {
  const read = (key: keyof Mapping) => row[mapping[key]]?.trim() || '';
  const amountOf = (field: keyof Mapping) => Number(read(field).replace(/,/g, ''));
  const date = read('Date');
  if (!isMatch(date, 'yyyy-MM-dd') || date.length !== 10) throw new Error('Expected YYYY-MM-DD');
  const debit = amountOf('Debit');
  const credit = amountOf('Credit');
  if (!Number.isFinite(debit + credit) || (debit && credit)) throw new Error('Check debit and credit');
  const type = debit ? 'expense' : credit ? 'income' : read('Type').toLowerCase();
  const amount = debit || credit || amountOf('Amount');
  if (!(amount > 0 && amount < 10000000) || !['expense', 'income'].includes(type)) throw new Error('Check amount and direction');
  const note = read('Note');
  if (note.length > 500) throw new Error('Note exceeds 500 characters');
  return { date, type, amount, note: note || null, merchant: read('Merchant') || null,
    tags: read('Tags').split(',').map(tag => tag.trim()).filter(Boolean), category: read('Category') };
}

export function signature(row: {date:string, amount:number, type:string, note:string | null}) {
  return JSON.stringify([row.date, Number(row.amount), row.type, row.note?.trim() || '']);
}
