import { format, addDays, parseISO } from 'date-fns';
import { useRecurringTransactions } from '@/hooks/useRecurringTransactions';
import { useSettings } from '@/hooks/useSettings';
import { money } from '@/lib/ledger';
import { ErrorState } from './ErrorState';

export function Upcoming() {
  const { recurringTransactions, isError, refetch } = useRecurringTransactions();
  const { settings } = useSettings();
  const cutoff = format(addDays(new Date(),30),'yyyy-MM-dd');
  const due = recurringTransactions.filter(item => item.is_active && item.next_due_date <= cutoff && item.type === 'expense');
  if (isError) return <ErrorState message="Could not load upcoming bills" onRetry={refetch}/>;
  if (!due.length) return null;
  return <details className="p-4 rounded-2xl bg-card shadow-premium">
    <summary>Bills due within 30 days · {due.length}</summary>
    {due.map(item => <p className="mt-3" key={item.id}>{format(parseISO(item.next_due_date),'MMM d')} · {item.note || item.categories?.name || 'Bill'} · {money(item.amount, settings?.currency)}</p>)}
  </details>;
}
