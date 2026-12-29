import { useState } from 'react';
import { format, parseISO, subMonths } from 'date-fns';
import { useSettings } from '@/hooks/useSettings';
import { useTransactions } from '@/hooks/useTransactions';
import { useCategories } from '@/hooks/useCategories';
import { money } from '@/lib/ledger';
import { ErrorState } from './ErrorState';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { toast } from 'sonner';

export function MonthPlan({month}:{month:string}) {
  const {settings,updateSettings,isUpdating} = useSettings();
  const {categories} = useCategories();
  const previous = subMonths(parseISO(month + '-01'),1);
  const {transactions,isError,isLoading,refetch} = useTransactions(previous);
  const [allocations, setAllocations] = useState<Record<string,number>>(settings?.allocations?.[month] || {});
  const previousLimit = settings?.budget_plan?.[format(previous,'yyyy-MM')] ?? settings?.monthly_budget;
  const [budget, setBudget] = useState(settings?.budget_plan?.[month] ?? settings?.monthly_budget ?? 0);
  const spent = transactions.reduce((total,row) => total + (row.type === 'expense' ? row.amount : 0),0);
  const remaining = Math.max(0,Math.round((previousLimit-spent)*100)/100);
  const difference = Math.round((budget - Object.values(allocations).reduce((sum,value) => sum+value,0))*100)/100;
  return <form className="space-y-3" onSubmit={event => {
    event.preventDefault();
    updateSettings({budget_plan:{...settings.budget_plan,[month]:budget},
      allocations:{...settings.allocations,[month]:allocations}}, {
      onSuccess:()=>toast.success('Monthly plan saved'),
      onError:()=>toast.error('Could not save plan'),
    });
  }}>
    <label>Budget for {month}<Input type="number" min="0" max="99999999.99" step="0.01" value={budget}
      onChange={e => setBudget(Number(e.target.value))}/></label>
    {isError ? <ErrorState onRetry={refetch}/> : !isLoading && remaining>0 &&
      <Button variant="outline" type="button" onClick={() => setBudget(Math.round((settings.monthly_budget+remaining)*100)/100)}>
        Default + {money(remaining,settings.currency)} unused
      </Button>}
    <p>Allocate the budget by category. Blank keeps the usual limit.</p>
    {categories.map(category => <label className="block" key={category.id}>{category.name}
      <Input type="number" min="0" step="0.01" placeholder="Unallocated" value={allocations[category.id] ?? ''}
        onChange={e => {
          const next = {...allocations};
          if (!e.target.value) delete next[category.id];
          else next[category.id] = Number(e.target.value);
          setAllocations(next);
        }}/>
    </label>)}
    <p>{money(difference,settings.currency)} unallocated</p>
    <Button disabled={isUpdating || difference<0}>Save plan</Button>
    <Button type="button" variant="outline" disabled={isUpdating} onClick={() => {
      const limits = {...settings.budget_plan};
      const plans = {...settings.allocations};
      delete limits[month];
      delete plans[month];
      updateSettings({budget_plan:limits,allocations:plans},{
        onSuccess:()=>{setBudget(settings.monthly_budget); setAllocations({});toast.success('Plan reset');},
        onError:()=>toast.error('Could not reset plan'),
      });
    }}>Reset month</Button>
  </form>;
}
