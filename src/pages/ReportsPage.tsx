import { label } from '@/lib/language';
import { YearReview } from '@/components/YearReview';
import { money, allRows } from '@/lib/ledger';
import { useState } from 'react';
import { BottomNav } from '@/components/BottomNav';
import { AddTransactionSheet } from '@/components/AddTransactionSheet';
import { useTransactions } from '@/hooks/useTransactions';
import { useSettings } from '@/hooks/useSettings';
import { useAuth } from '@/hooks/useAuth';
import { format, subMonths, startOfMonth, endOfMonth } from 'date-fns';
import { ChevronLeft, ChevronRight, TrendingUp, TrendingDown, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useQuery } from '@tanstack/react-query';
import { cn } from '@/lib/utils';
import { BarChart, Bar, XAxis, ResponsiveContainer, Cell } from 'recharts';
import { ErrorState } from '@/components/ErrorState';

export default function ReportsPage() {
  const [showAddSheet, setShowAddSheet] = useState(false);
  const [year, showYear] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(new Date());
  
  const { totals, isLoading, isError: transactionsError, refetch: retryTransactions } = useTransactions(selectedMonth);
  const { settings, isError: settingsError, refetch: retrySettings } = useSettings();

  const { user } = useAuth();
  const userId = user?.id;

  const { totals: previousTotals, isError: previousTotalsError, refetch: retryPreviousTotals } = useTransactions(subMonths(selectedMonth, 1));
  const firstMonth = subMonths(selectedMonth, 5);
  const { data: monthlyData = [], isError: monthlyDataError, refetch: retryMonthlyData } = useQuery({
    queryKey: ['transactions', userId, 'trend', format(selectedMonth, 'yyyy-MM')],
    enabled: !!userId,
    queryFn: async () => {
      const rows = await allRows((start, end) => supabase.from('transactions')
        .select('type, amount, date', { count: 'exact' }).eq('user_id', userId!)
        .gte('date', format(startOfMonth(firstMonth), 'yyyy-MM-dd'))
        .lte('date', format(endOfMonth(selectedMonth), 'yyyy-MM-dd'))
        .order('id').range(start, end));
      return Array.from({ length: 6 }, (_, index) => {
        const date = subMonths(selectedMonth, 5 - index);
        const key = format(date, 'yyyy-MM');
        const bucket = { month: format(date, 'MMM'), income: 0, expenses: 0 };
        for (const row of rows) {
          if (row.date.startsWith(key)) bucket[row.type === 'income' ? 'income' : 'expenses'] += Number(row.amount);
        }
        return bucket;
      });
    },
  });

  const incomeChange = previousTotals?.income 
    ? ((totals.income - previousTotals.income) / previousTotals.income) * 100 
    : 0;
  const expenseChange = previousTotals?.expenses 
    ? ((totals.expenses - previousTotals.expenses) / previousTotals.expenses) * 100 
    : 0;

  const savingsRate = totals.income > 0 
    ? ((totals.income - totals.expenses) / totals.income) * 100 
    : 0;

  return (
    <div className="min-h-screen bg-background pb-24">
      {/* Header */}
      <header className="px-5 pt-safe-top pb-4">
        <div className="flex items-center justify-between pt-4">
          <h1 className="text-2xl font-bold text-foreground">{label('Reports', 'रिपोर्ट')}</h1>
          <button className="print:hidden underline" onClick={() => window.print()}>Print / Save PDF</button>
        </div>

        {/* Month Selector */}
        <div className="flex items-center justify-center gap-4 mt-4">
          <button
            aria-label="Previous month" onClick={() => setSelectedMonth(subMonths(selectedMonth, 1))}
            className="p-2 rounded-full hover:bg-muted transition-colors"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <span className="text-lg font-medium min-w-[140px] text-center">
            {format(selectedMonth, 'MMMM yyyy')}
          </span>
          <button
            onClick={() => setSelectedMonth(subMonths(selectedMonth, -1))}
            className="p-2 rounded-full hover:bg-muted transition-colors"
            aria-label="Next month" disabled={format(selectedMonth, 'yyyy-MM') === format(new Date(), 'yyyy-MM')}
          >
            <ChevronRight className={cn(
              'h-5 w-5',
              format(selectedMonth, 'yyyy-MM') === format(new Date(), 'yyyy-MM') && 'opacity-30'
            )} />
          </button>
        </div>
      </header>

      <main className="px-5 space-y-6">
        {transactionsError || settingsError || previousTotalsError || monthlyDataError ? (
          <ErrorState onRetry={() => Promise.all([
            retryTransactions(),
            retrySettings(),
            retryPreviousTotals(),
            retryMonthlyData(),
          ])} />
        ) : (
          <>
        <button className="underline print:hidden" onClick={() => showYear(!year)}>{year ? 'Hide year' : 'Review year'}</button>
        {year && <YearReview year={selectedMonth.getFullYear()} />}
        {/* Summary Cards */}
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-card rounded-2xl p-4 shadow-premium">
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp className="h-4 w-4 text-success" />
              <span className="text-sm text-muted-foreground">{label('Income', 'आय')}</span>
            </div>
            <p className="text-xl font-bold text-foreground">
              {money(totals.income, settings?.currency)}
            </p>
            {previousTotals.income > 0 ? (
              <div className={cn(
                'flex items-center gap-1 text-xs mt-1',
                incomeChange >= 0 ? 'text-success' : 'text-destructive'
              )}>
                {incomeChange >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                {Math.abs(incomeChange).toFixed(0)}% vs last month
              </div>
            ) : (
              <p className="text-xs mt-1 text-muted-foreground">No prior income</p>
            )}
          </div>

          <div className="bg-card rounded-2xl p-4 shadow-premium">
            <div className="flex items-center gap-2 mb-2">
              <TrendingDown className="h-4 w-4 text-destructive" />
              <span className="text-sm text-muted-foreground">{label('Expenses', 'खर्च')}</span>
            </div>
            <p className="text-xl font-bold text-foreground">
              {money(totals.expenses, settings?.currency)}
            </p>
            {previousTotals.expenses > 0 ? (
              <div className={cn(
                'flex items-center gap-1 text-xs mt-1',
                expenseChange <= 0 ? 'text-success' : 'text-destructive'
              )}>
                {expenseChange <= 0 ? <ArrowDownRight className="h-3 w-3" /> : <ArrowUpRight className="h-3 w-3" />}
                {Math.abs(expenseChange).toFixed(0)}% vs last month
              </div>
            ) : (
              <p className="text-xs mt-1 text-muted-foreground">No prior expenses</p>
            )}
          </div>
        </div>

        {/* Savings Rate */}
        <div className="bg-card rounded-2xl p-5 shadow-premium">
          <h2 className="text-lg font-semibold text-foreground mb-4">{label('Savings Rate', 'बचत दर')}</h2>
          <div className="flex items-end gap-4">
            <span className="text-4xl font-bold text-foreground">
              {totals.income ? savingsRate.toFixed(0) + '%' : '—'}
            </span>
            <span className="text-muted-foreground pb-1">
              {money((totals.income - totals.expenses), settings?.currency)} saved
            </span>
          </div>
          <div className="h-3 bg-muted rounded-full mt-4 overflow-hidden">
            <div 
              className={cn(
                'h-full rounded-full transition-all',
                savingsRate < 0 ? 'bg-destructive' : 'bg-success'
              )}
              style={{ width: `${Math.max(0, Math.min(savingsRate, 100))}%` }}
            />
          </div>
        </div>

        {/* Monthly Trend Chart */}
        <div className="bg-card rounded-2xl p-5 shadow-premium">
          <h2 className="text-lg font-semibold text-foreground mb-4">{format(firstMonth, 'MMM yyyy')} – {format(selectedMonth, 'MMM yyyy')}</h2>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={monthlyData}>
              <XAxis 
                dataKey="month" 
                axisLine={false} 
                tickLine={false}
                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
              />
              <Bar dataKey="income" radius={[4, 4, 0, 0]}>
                {monthlyData.map((_, index) => (
                  <Cell 
                    key={`income-${index}`} 
                    fill="hsl(var(--success))"
                  />
                ))}
              </Bar>
              <Bar dataKey="expenses" radius={[4, 4, 0, 0]}>
                {monthlyData.map((_, index) => (
                  <Cell 
                    key={`expenses-${index}`} 
                    fill="hsl(var(--destructive))"
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <details><summary>Monthly totals</summary>
            {monthlyData.map(row => <p key={row.month}>{row.month} · Income {money(row.income, settings?.currency)} · Expenses {money(row.expenses, settings?.currency)}</p>)}
          </details>
          <div className="flex items-center justify-center gap-6 mt-2">
            <div className="flex items-center gap-2">
              <div className="h-3 w-3 rounded bg-success" />
              <span className="text-sm text-muted-foreground">{label('Income', 'आय')}</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-3 w-3 rounded bg-destructive" />
              <span className="text-sm text-muted-foreground">{label('Expenses', 'खर्च')}</span>
            </div>
          </div>
        </div>
          </>
        )}
      </main>

      <BottomNav onAddClick={() => setShowAddSheet(true)} />
      <AddTransactionSheet open={showAddSheet} onOpenChange={setShowAddSheet} />
    </div>
  );
}
