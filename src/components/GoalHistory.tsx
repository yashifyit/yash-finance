import { addMonths, startOfMonth, format } from 'date-fns';
import { useAccounts } from '@/hooks/useAccounts';
import { useSavingsGoals } from '@/hooks/useSavingsGoals';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { toast } from 'sonner';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { money, allRows } from '@/lib/ledger';
import { ErrorState } from './ErrorState';
import type { SavingsGoal } from '@/hooks/useSavingsGoals';

export function GoalHistory({goal,currency}:{goal:SavingsGoal,currency:string}) {
  const {data:accounts = []} = useAccounts();
  const {updateGoal,isUpdating} = useSavingsGoals();
  const {data = [],isError,refetch} = useQuery({
    queryKey:['savings_goals',goal.user_id,'history',goal.id],
    queryFn: () => allRows((start,end) => supabase.from('goal_history')
      .select('*',{count:'exact'}).eq('goal_id',goal.id).order('created_at').order('id').range(start,end)),
  });
  const changes = data.filter(item => !item.opening);
  const elapsed = changes.length ? Date.now() - Date.parse(changes[0].created_at) : 0;
  const gained = changes.slice(1).reduce((sum,row) => sum+row.amount,0);
  const target = Date.now() + elapsed * (goal.target_amount - goal.current_amount) / gained;
  return <details className="text-sm mt-2">
    <summary>Contribution history and monthly savings</summary>
    <form className="space-y-2 my-3" onSubmit={event => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      const funding = String(fields.get('from') || '') || null;
      const savings = String(fields.get('to') || '') || null;
      if (!!funding !== !!savings || (funding && funding === savings)) return toast.error('Choose two different accounts or leave both blank');
      const amount = Number(fields.get('amount'));
      updateGoal({id:goal.id, monthly_amount:amount || null,
        next_contribution:amount ? format(startOfMonth(addMonths(new Date(),1)),'yyyy-MM-dd') : null,
        funding_account:funding, savings_account:savings}, {
          onSuccess:()=>toast.success('Schedule updated'),
          onError:()=>toast.error('Schedule could not be saved'),
        });
    }}>
      <label>Monthly contribution on the first day (clear to stop)
        <Input name="amount" type="number" min="0.01" step="0.01" defaultValue={goal.monthly_amount}/>
      </label>
      <p>Optionally record a transfer between two tracked accounts. This only updates your ledger.</p>
      {['from','to'].map(key => <label className="block" key={key}>{key} <select name={key} className="bg-card"
        defaultValue={(key === 'from' ? goal.funding_account : goal.savings_account) || ''}>
        <option value="">No transfer</option>
        {accounts.map(account => <option key={account.id} value={account.id}>{account.name}</option>)}
      </select></label>)}
      <Button disabled={isUpdating}>Save schedule</Button>
      {goal.next_contribution && <p>Next contribution {goal.next_contribution}</p>}
    </form>
    {isError ? <ErrorState onRetry={refetch} /> : <>
      {!goal.is_completed && <p>{elapsed >= 86400000 * 30 && gained > 0 && Number.isFinite(target)
        ? 'At this pace, estimated completion ' + new Date(target).toLocaleDateString()
        : 'More history needed to estimate completion'}</p>}
      {data.map(row => <p key={row.id}>{row.opening ? 'Opening balance' : new Date(row.created_at).toLocaleDateString()} · {money(row.amount,currency)}</p>)}
    </>}
  </details>;
}
