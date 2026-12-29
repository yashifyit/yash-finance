import { FirstRun } from '@/components/FirstRun';
import { Reminders } from '@/components/Reminders';
import { label } from '@/lib/language';
import { useState } from 'react';
import { Upcoming } from '@/components/Upcoming';
import { Accounts } from '@/components/Accounts';
import { BalanceCard } from '@/components/BalanceCard';
import { TransactionList } from '@/components/TransactionList';
import { BottomNav } from '@/components/BottomNav';
import { AddTransactionSheet } from '@/components/AddTransactionSheet';
import { useTransactions, TransactionWithCategory } from '@/hooks/useTransactions';
import { useSettings } from '@/hooks/useSettings';
import { format } from 'date-fns';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ErrorState } from '@/components/ErrorState';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
}

export default function HomePage() {
  const [hidden, hide] = useState(() => localStorage.getItem('hide-balances') === 'yes');
  const [showAddSheet, setShowAddSheet] = useState(() => new URLSearchParams(location.search).has('add'));
  const [editingTransaction, setEditingTransaction] = useState<TransactionWithCategory | null>(null);
  const { transactions, offline, lastSync, isLoading, isError: transactionsError, refetch: retryTransactions } = useTransactions();
  const { settings, isError: settingsError, refetch: retrySettings } = useSettings();

  const greeting = getGreeting();
  const userName = settings?.user_name;

  return (
    <div className="min-h-screen bg-background pb-24">
      {/* Header */}
      <header className="px-5 pt-safe-top pb-4">
        <div className="flex items-center justify-between pt-4">
          <div>
            <p className="text-sm text-muted-foreground">{format(new Date(), 'EEEE')}</p>
            <h1 className="text-2xl font-bold text-foreground">
              {greeting}{userName ? `, ${userName}` : ''}
            </h1>
          </div>
          <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center">
            <button aria-label={hidden ? 'Show amounts' : 'Hide amounts'} aria-pressed={hidden} onClick={() => {
              localStorage.setItem('hide-balances', hidden ? 'no' : 'yes');
              document.documentElement.classList.toggle('private-view', !hidden);
              hide(!hidden);
            }}>{hidden ? 'Show' : 'Hide'}</button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main key={String(hidden)} className="px-5 space-y-6">
        {transactionsError || settingsError ? (
          <ErrorState onRetry={() => Promise.all([retryTransactions(), retrySettings()])} />
        ) : (
          <>
        {offline && <p role="status">Offline · {lastSync ? 'Last sync ' + lastSync : 'No cached month available'}</p>}
        {/* Balance Card */}
        <BalanceCard />
        <Accounts />
        <Upcoming />
        <Reminders />

        {!isLoading && !offline && transactions.length === 0 && <FirstRun onAdd={() => setShowAddSheet(true)}/>}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold text-foreground">{label('Recent Transactions', 'हाल के लेनदेन')}</h2>
            <Link 
              to="/analytics" 
              className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              See all
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="bg-card rounded-2xl shadow-premium overflow-hidden">
            <TransactionList
              transactions={transactions}
              isLoading={isLoading}
              limit={5}
              showDate
              onTransactionClick={(transaction) => {
                setEditingTransaction(transaction);
                setShowAddSheet(true);
              }}
            />
          </div>
        </section>
          </>
        )}
      </main>

      {/* Bottom Navigation */}
      <BottomNav onAddClick={() => {
        setEditingTransaction(null);
        setShowAddSheet(true);
      }} />

      {/* Add/Edit Transaction Sheet */}
      <AddTransactionSheet 
        open={showAddSheet} 
        onOpenChange={(open) => {
          setShowAddSheet(open);
          if (!open) setEditingTransaction(null);
        }}
        editTransaction={editingTransaction}
      />
    </div>
  );
}
