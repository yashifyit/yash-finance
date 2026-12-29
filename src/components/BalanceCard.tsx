import { label } from '@/lib/language';
import { format } from 'date-fns';
import { money, forecast } from '@/lib/ledger';
import { useSettings } from '@/hooks/useSettings';
import { useTransactions } from '@/hooks/useTransactions';
import { cn } from '@/lib/utils';
import { TrendingUp, TrendingDown } from 'lucide-react';

export function BalanceCard() {
  const { settings, isLoading: settingsLoading } = useSettings();
  const { balance, totals, isLoading: transactionsLoading } = useTransactions();

  const isLoading = settingsLoading || transactionsLoading;

  const monthlyBudget = settings?.budget_plan?.[format(new Date(), 'yyyy-MM')] ?? settings?.monthly_budget ?? 0;
  const estimate = forecast(totals.expenses, monthlyBudget, new Date());
  const budgetUsed = monthlyBudget ? (totals.expenses / monthlyBudget) * 100 : 0;

  if (isLoading) {
    return (
      <div className="card-gradient shadow-premium rounded-2xl p-6 space-y-6">
        <div className="skeleton-loader h-8 w-32" />
        <div className="skeleton-loader h-12 w-48" />
        <div className="skeleton-loader h-2 w-full rounded-full" />
        <div className="flex justify-between">
          <div className="skeleton-loader h-16 w-28" />
          <div className="skeleton-loader h-16 w-28" />
        </div>
      </div>
    );
  }

  return (
    <div className="card-gradient shadow-premium rounded-2xl p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
          {label("This Month's Balance", "इस महीने का शेष")}
        </span>
      </div>

      {/* Balance */}
      <div className="space-y-1">
        <h1 className="text-4xl font-bold tracking-tight text-foreground">
          {money(balance, settings?.currency)}
        </h1>
      </div>

      {/* Income & Expenses */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-success">
            <TrendingUp className="h-4 w-4" />
            <span className="text-xs font-medium uppercase tracking-wide">{label('Income', 'आय')}</span>
          </div>
          <p className="text-xl font-semibold text-foreground">
            {money(totals.income, settings?.currency)}
          </p>
        </div>
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-destructive">
            <TrendingDown className="h-4 w-4" />
            <span className="text-xs font-medium uppercase tracking-wide">{label('Expenses', 'खर्च')}</span>
          </div>
          <p className="text-xl font-semibold text-foreground">
            {money(totals.expenses, settings?.currency)}
          </p>
        </div>
      </div>

      {estimate ? (
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">{label('Monthly Budget', 'मासिक बजट')}</span>
          <span className={cn(
            'font-medium',
            budgetUsed > 100 ? 'text-destructive' : 'text-foreground'
          )}>
            {budgetUsed.toFixed(0)}% used
          </span>
        </div>
        <div className="h-2 bg-muted rounded-full overflow-hidden">
          <div 
            className={cn(
              'h-full rounded-full transition-all duration-500',
              budgetUsed > 100 ? 'bg-destructive' : budgetUsed > 80 ? 'bg-amber-500' : 'bg-foreground'
            )}
            style={{ width: `${Math.min(budgetUsed, 100)}%` }}
          />
        </div>
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>{money(totals.expenses, settings?.currency)}</span>
          <span>{money(monthlyBudget, settings?.currency)}</span>
        </div>
        <p className="text-sm">Daily budget remaining {money(estimate.daily, settings?.currency)}</p>
        <p className="text-xs text-muted-foreground">At this pace, month-end spending is estimated at {money(estimate.projected, settings?.currency)}. Daily budget divides unspent funds across days left, including today.</p>
      </div>
      ) : <p>No monthly budget set</p>}
    </div>
  );
}
