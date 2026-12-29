import { useState } from 'react';
import { addMonths, format, parseISO } from 'date-fns';
import { useSettings } from '@/hooks/useSettings';
import { useTransactions } from '@/hooks/useTransactions';
import { money } from '@/lib/ledger';
import { loanSchedule } from '@/lib/loan';
import { Input } from './ui/input';
import { Button } from './ui/button';
import { ErrorState } from './ErrorState';

export function PlanningTools() {
  const { settings, updateSettings, isUpdating } = useSettings();
  const [message, setMessage] = useState('');
  const loan = settings?.loan;
  const schedule = loan ? loanSchedule(loan.principal, loan.rate, loan.months) : [];
  const display = (value:number) => money(value, settings?.currency);
  const challenge = settings?.challenge;
  const {transactions,isError,refetch,isLoading} = useTransactions(challenge ? parseISO(challenge) : undefined);
  const expenses = transactions.filter(t => t.type === 'expense' && t.date === challenge);
  const feedback = {
    onSuccess: () => setMessage('Saved'),
    onError: () => setMessage('Save failed. Please try again.'),
  };
  return <section className="bg-card rounded-2xl shadow-premium p-4 space-y-4">
    <details>
      <summary>Loan repayment plan</summary>
      <p className="text-sm my-2">Estimate for fixed monthly payments on a reducing balance, excluding fees and extra payments.</p>
      <form onSubmit={e => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        updateSettings({loan:{principal:Number(data.get('principal')), rate:Number(data.get('rate')),
          months:Number(data.get('months')),first:String(data.get('first'))}},feedback);
      }}>
        <label>Principal<Input type="number" name="principal" required min="0.01" step="0.01" defaultValue={loan?.principal}/></label>
        <label>Annual interest (%)<Input type="number" name="rate" required min="0" step="0.01" defaultValue={loan?.rate}/></label>
        <label>Months<Input type="number" name="months" required min="1" max="600" defaultValue={loan?.months}/></label>
        <label>First payment<Input type="date" name="first" required defaultValue={loan?.first}/></label>
        <Button disabled={isUpdating}>Save and calculate</Button>
      </form>
      {!!schedule.length && <>
        <p>Monthly payment {display(schedule[0].payment)} · Total interest {display(schedule.reduce((sum,item)=>sum+item.interest,0))}</p>
        <div className="overflow-auto max-h-72"><table className="text-sm text-left w-full">
          <thead><tr><th>Due</th><th>Principal</th><th>Interest</th><th>Balance</th></tr></thead>
          <tbody>{schedule.map((row,i) => <tr key={i}>
            <td>{format(addMonths(parseISO(loan.first),i),'PP')}</td>
            <td>{display(row.principal)}</td><td>{display(row.interest)}</td><td>{display(row.balance)}</td>
          </tr>)}</tbody>
        </table></div>
        <Button variant="outline" onClick={() => updateSettings({loan:null}, feedback)}>Remove plan</Button>
      </>}
    </details>
    <details>
      <summary>No-spend day</summary>
      <label>Choose a day<Input type="date" value={challenge || ''} disabled={isUpdating} onChange={e =>
        updateSettings({challenge:e.target.value || null},feedback)}/></label>
      {challenge && <>
        {isError ? <ErrorState onRetry={refetch}/> : !isLoading &&
          <p>{expenses.length ? 'Recorded spending ' + display(expenses.reduce((sum,item)=>sum+item.amount,0)) :
            challenge < format(new Date(),'yyyy-MM-dd') ? 'No expenses recorded that day' : 'No expenses logged yet'}</p>}
        <Button variant="outline" onClick={() => updateSettings({challenge:null},feedback)}>Stop challenge</Button>
      </>}
    </details>
    <p role="status">{message}</p>
  </section>;
}
