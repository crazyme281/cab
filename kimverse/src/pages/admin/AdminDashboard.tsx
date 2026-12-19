import { IonButton } from '@ionic/react';
import Page from '../../components/Page';
import { ErrorText, Loading } from '../../components/States';
import { formatKobo } from '../../lib/format';
import { useLoad } from '../../lib/hooks';
import { dashboardStats } from '../../services/admin';

export default function AdminDashboard() {
  const { data: s, loading, error } = useLoad(dashboardStats, [], true);
  return (
    <Page title="Dashboard" menu>
      <ErrorText message={error} />
      {loading && !s ? <Loading /> : s && (
        <>
          <div className="stat-grid">
            <div className="stat"><div className="v">{s.total_orders}</div><div className="l">Total orders & requests</div></div>
            <div className="stat"><div className="v">{s.pending_payments}</div><div className="l">Payments to verify</div></div>
            <div className="stat"><div className="v">{formatKobo(s.verified_revenue_kobo)}</div><div className="l">Verified revenue</div></div>
            <div className="stat"><div className="v">{s.customers}</div><div className="l">Customers</div></div>
            <div className="stat"><div className="v">{s.awaiting_quotes}</div><div className="l">Quotations needed</div></div>
          </div>
          <div className="ion-padding">
            <IonButton expand="block" routerLink="/admin/payments">Verify payments</IonButton>
            <IonButton expand="block" fill="outline" routerLink="/admin/orders">Manage orders</IonButton>
          </div>
        </>
      )}
    </Page>
  );
}
