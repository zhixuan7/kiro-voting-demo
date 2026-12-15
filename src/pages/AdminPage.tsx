import { AdminDashboard } from '@/features/admin/AdminDashboard';
import { AdminGate } from '@/features/admin/AdminGate';

export function AdminPage() {
  return (
    <AdminGate>
      <AdminDashboard />
    </AdminGate>
  );
}
