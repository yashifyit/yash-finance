import { DeviceLock } from './components/DeviceLock';
import { lazy, Suspense } from 'react';
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { recordFailure } from '@/lib/diagnostics';
import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { useSyncQueue } from '@/hooks/useOfflineLedger';
import { ChatWidget } from "@/components/ChatWidget";
import { ThemeSync } from "@/components/ThemeSync";
import ProtectedRoute from "@/components/ProtectedRoute";
import HomePage from "./pages/HomePage";
const AnalyticsPage = lazy(() => import("./pages/AnalyticsPage"));
const ReportsPage = lazy(() => import("./pages/ReportsPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));
const Recovery = lazy(() => import("./pages/Recovery"));
import AuthPage from "./pages/AuthPage";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient({
  mutationCache: new MutationCache({onError: () => recordFailure('save')}),
});

function AccountChat() {
  const { user } = useAuth();
  useSyncQueue(user?.id);
  return user ? <ChatWidget key={user.id} /> : null;
}

function SessionRoutes() {
  const {user} = useAuth();
  return <Routes>
    <Route path="/reset" element={<Recovery />} />
    <Route path="/auth" element={<AuthPage />} />
    <Route path="/" element={<ProtectedRoute><HomePage key={user?.id} /></ProtectedRoute>} />
    <Route path="/analytics" element={<ProtectedRoute><AnalyticsPage key={user?.id} /></ProtectedRoute>} />
    <Route path="/reports" element={<ProtectedRoute><ReportsPage key={user?.id} /></ProtectedRoute>} />
    <Route path="/settings" element={<ProtectedRoute><SettingsPage key={user?.id} /></ProtectedRoute>} />
    <Route path="*" element={<NotFound />} />
  </Routes>;
}

function Workspace() {
  const {user,loading} = useAuth();
  if (loading) return <p role="status">Loading…</p>;
  return <DeviceLock key={user?.id}>
    <Suspense fallback={<p role="status">Loading…</p>}><SessionRoutes /></Suspense>
    <AccountChat />
  </DeviceLock>;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <ThemeSync />
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Workspace />
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
