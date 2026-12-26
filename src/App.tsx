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

  let view: React.ReactNode;
  if (route === '/inventory' || route.startsWith('/cars/')) {
    view = <InventoryPage />;
  } else if (route === '/order') {
    view = <TestDriveOrderPage />;
  } else if (route === '/chat') {
    view = <SupportChatPage />;
  } else if (route === '/login') {
    view = <AuthPage />;
  } else if (route === '/dashboard') {
    view = <CustomerDashboard />;
  } else if (route === '/driver') {
    view = <StaffDashboard />;
  } else if (route === '/admin') {
    view = <AdminDashboard />;
  } else if (route === '/reviews') {
    view = <ReviewsPage />;
  } else if (route.startsWith('/legal/')) {
    const slug = route.replace('/legal/', '');
    view = <LegalPageView slug={slug} />;
  } else {
    view = <HomePage />;
  }

  return (
    <div key={route} className="page-slide-enter">
      {view}
    </div>
  );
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
