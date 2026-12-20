import React from 'react';
import { AppProvider, useApp } from './contexts/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { InventoryPage } from './pages/InventoryPage';
import { TestDriveOrderPage } from './pages/TestDriveOrderPage';
import { SupportChatPage } from './pages/SupportChatPage';
import { AuthPage } from './pages/AuthPage';
import { CustomerDashboard } from './pages/CustomerDashboard';
import { StaffDashboard } from './pages/StaffDashboard';
import { AdminDashboard } from './pages/AdminDashboard';
import { LegalPageView, ReviewsPage } from './pages/PublicInfoPages';

const AppRouter: React.FC = () => {
  const { route } = useApp();

  if (route === '/inventory' || route.startsWith('/cars/')) {
    return <InventoryPage />;
  }
  if (route === '/order') {
    return <TestDriveOrderPage />;
  }
  if (route === '/chat') {
    return <SupportChatPage />;
  }
  if (route === '/login') {
    return <AuthPage />;
  }
  if (route === '/dashboard') {
    return <CustomerDashboard />;
  }
  if (route === '/driver') {
    return <StaffDashboard />;
  }
  if (route === '/admin') {
    return <AdminDashboard />;
  }
  if (route === '/reviews') {
    return <ReviewsPage />;
  }
  if (route.startsWith('/legal/')) {
    const slug = route.replace('/legal/', '');
    return <LegalPageView slug={slug} />;
  }
  return <HomePage />;
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <Layout>
          <AppRouter />
        </Layout>
      </AppProvider>
    </ErrorBoundary>
  );
}
