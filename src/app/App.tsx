import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ToastProvider, ToastViewport } from '@/components/ui/toast';
import { AdminPage } from '@/pages/AdminPage';
import { BookingPage } from '@/pages/BookingPage';
import { HomePage } from '@/pages/HomePage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { VotePage } from '@/pages/VotePage';
import { VotingPage } from '@/pages/VotingPage';
import { AppShell } from './AppShell';
import { PresentationProvider } from './presentation';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/voting" element={<VotingPage />} />
        <Route path="/vote" element={<VotePage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/booking/:id" element={<BookingPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export function App() {
  return (
    <PresentationProvider>
      <ToastProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
        <ToastViewport />
      </ToastProvider>
    </PresentationProvider>
  );
}
