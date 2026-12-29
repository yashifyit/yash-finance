import { label } from '@/lib/language';
import { useTransactions } from '@/hooks/useTransactions';
import { useSettings } from '@/hooks/useSettings';
import { money } from '@/lib/ledger';
import { ErrorState } from './ErrorState';

export function YearReview({year}:{year:number}) {
  const {transactions, isLoading, isError, refetch} = useTransactions(undefined,true);
  const {settings} = useSettings();
  if (isError) return <ErrorState onRetry={refetch} />;
  if (isLoading) return <p>Loading year…</p>;
  const months = Array.from({length:12}, () => ({income:0,expense:0}));
  const merchants = new Map<string, number>();
  const groups = new Map<string, number[]>();
  for (const row of transactions) {
    if (!row.date.startsWith(String(year))) continue;
    const month = Number(row.date.slice(5,7)) - 1;
    months[month][row.type] += row.amount;
    if (row.type !== 'expense') continue;
    if (row.merchant) merchants.set(row.merchant,(merchants.get(row.merchant) || 0) + row.amount);
    const name = row.categories?.name || 'Uncategorized';
    if (!groups.has(name)) groups.set(name, Array(12).fill(0));
    groups.get(name)[month] += row.amount;
  }
  const display = (amount:number) => money(amount, settings?.currency);
  const monthLabel = (index:number) => new Date(year,index,1).toLocaleDateString(document.documentElement.lang === "hi" ? "hi-IN" : undefined,{month:'short'});
  return <section className="space-y-3 p-4 bg-card rounded-2xl">
    <h2 className="font-semibold">{year} review</h2>
    <table className="w-full text-sm text-left">
      <thead><tr><th>Month</th><th>{label('Income', 'आय')}</th><th>{label('Expenses', 'खर्च')}</th></tr></thead>
      <tbody>{months.map((row,i) => <tr key={i}><td>{monthLabel(i)}</td><td>{display(row.income)}</td><td>{display(row.expense)}</td></tr>)}</tbody>
    </table>
    <h3>Category trends</h3>
    {[...groups].map(([name,values]) => <details key={name}>
      <summary>{name} · {display(values.reduce((a,b) => a+b,0))}</summary>
      {values.map((amount,i) => <p key={i}>{monthLabel(i)} <meter max={Math.max(...values,1)} value={amount}/> {display(amount)}</p>)}
    </details>)}
    {merchants.size > 0 && <h3>Top merchants</h3>}
    {[...merchants].sort((a,b) => b[1]-a[1]).slice(0,5).map(([name,total]) => <p key={name}>{name} · {display(total)}</p>)}
  </section>;
}
