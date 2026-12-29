import { addMonths, format, parseISO, subMonths } from 'date-fns';
import { useTransactions, type TransactionWithCategory } from '@/hooks/useTransactions';
import { useRecurringTransactions } from '@/hooks/useRecurringTransactions';
import { useSettings } from '@/hooks/useSettings';
import { money } from '@/lib/ledger';
import { Button } from './ui/button';
import { ErrorState } from './ErrorState';
import { toast } from 'sonner';

export function SubscriptionReview() {
  const {transactions,isLoading,isError,refetch} = useTransactions(undefined,true);
  const {recurringTransactions,addRecurring,isAdding} = useRecurringTransactions();
  const {settings} = useSettings();
  if (isError) return <ErrorState onRetry={refetch}/>;
  if (isLoading) return <p>Checking recent expenses…</p>;
  const cutoff = format(subMonths(new Date(),6),'yyyy-MM-dd');
  const groups = new Map<string,TransactionWithCategory[]>();
  for (const entry of transactions) {
    const name = (entry.merchant || entry.note)?.trim().toLowerCase();
    if (!name || entry.type !== 'expense' || entry.date < cutoff || entry.is_recurring) continue;
    if (!groups.has(name)) groups.set(name,[]);
    groups.get(name).push(entry);
  }
  const suggestions = [...groups].filter(([name,rows]) => {
    if (recurringTransactions.some(item => item.note?.toLowerCase() === name)) return false;
    const latest = rows[0];
    return [1,2].every(offset => rows.some(row =>
      row.date.startsWith(format(subMonths(parseISO(latest.date),offset),'yyyy-MM')) &&
      Math.abs(row.amount-latest.amount) <= latest.amount*0.05));
  });
  if (!suggestions.length) return <p>No monthly patterns found.</p>;
  return <>{suggestions.map(([name,[entry]]) => {
    const anchor = parseISO(entry.date);
    let offset = 1;
    while (addMonths(anchor,offset) < new Date()) offset++;
    const next = format(addMonths(anchor,offset),'yyyy-MM-dd');
    return <div key={name} className="py-3">
      <p>{name} · {money(entry.amount, settings?.currency)} monthly from {next}</p>
      <Button disabled={isAdding} onClick={() => addRecurring({
        type:'expense',amount:entry.amount,category_id:entry.category_id,note:name,
        frequency:'monthly',start_date:entry.date,next_due_date:next,
      },{onError:()=>toast.error('Could not schedule payment')})}>Confirm monthly schedule</Button>
    </div>;
  })}</>;
}
