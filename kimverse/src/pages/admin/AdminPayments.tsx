import { useState } from 'react';
import { IonBadge, IonButton, IonSegment, IonSegmentButton, IonLabel, useIonAlert, useIonToast } from '@ionic/react';
import Page from '../../components/Page';
import { Empty, ErrorText, Loading } from '../../components/States';
import { errMsg, formatDate, formatKobo, toKobo, TYPE_LABEL } from '../../lib/format';
import { useLoad } from '../../lib/hooks';
import { approvePayment, listPayments, rejectPayment, type PaymentRow } from '../../services/admin';
import { getReceiptUrl } from '../../services/payments';

export default function AdminPayments() {
  const [tab, setTab] = useState<'pending_verification' | 'reviewed'>('pending_verification');
  const { data, loading, error, reload } = useLoad(() => listPayments(tab), [tab], true);
  const [alert] = useIonAlert();
  const [toast] = useIonToast();

  const run = async (fn: () => Promise<void>, ok: string) => {
    try { await fn(); await toast({ message: ok, duration: 2000, color: 'success' }); reload(); }
    catch (e) { await toast({ message: errMsg(e), duration: 4000, color: 'danger' }); reload(); }
  };

  const approve = (p: PaymentRow) => alert({
    header: 'Approve payment',
    message: `Confirm in your bank account that the money has been received. Expected ${formatKobo(p.amount_expected_kobo)}.`,
    inputs: [{ name: 'amount', type: 'number', label: 'Amount actually received (₦)', value: String(p.amount_expected_kobo / 100), min: 0 }],
    buttons: [
      { text: 'Cancel', role: 'cancel' },
      { text: 'Approve', handler: (d: { amount: string }) => {
        const k = toKobo(d.amount);
        if (!(k > 0)) return false;
        void run(() => approvePayment(p.id, k), 'Payment approved');
        return true;
      } },
    ],
  });

  const reject = (p: PaymentRow) => alert({
    header: 'Reject payment',
    message: 'The customer will see this reason.',
    inputs: [{ name: 'reason', type: 'textarea', placeholder: 'e.g. Amount not received in our account' }],
    buttons: [
      { text: 'Cancel', role: 'cancel' },
      { text: 'Reject', role: 'destructive', handler: (d: { reason: string }) => {
        if (!d.reason?.trim()) return false;
        void run(() => rejectPayment(p.id, d.reason.trim()), 'Payment rejected');
        return true;
      } },
    ],
  });

  const view = async (path: string) => {
    try { window.open(await getReceiptUrl(path), '_blank', 'noopener'); } catch (e) { await toast({ message: errMsg(e), duration: 3000, color: 'danger' }); }
  };

  return (
    <Page title="Payment Verification" menu>
      <IonSegment value={tab} onIonChange={(e) => setTab(e.detail.value as typeof tab)}>
        <IonSegmentButton value="pending_verification"><IonLabel>Pending</IonLabel></IonSegmentButton>
        <IonSegmentButton value="reviewed"><IonLabel>Reviewed</IonLabel></IonSegmentButton>
      </IonSegment>
      <ErrorText message={error} />
      {loading ? <Loading /> : !data?.length ? <Empty>Nothing here.</Empty> : data.map((p) => (
        <div className="panel" key={p.id}>
          <div className="row"><strong>{p.order?.reference}</strong>
            <IonBadge color={p.status === 'approved' ? 'success' : p.status === 'rejected' ? 'danger' : 'warning'}>{p.status.replace('_', ' ')}</IonBadge></div>
          <div className="muted">{p.order?.profile?.full_name} · {p.order?.profile?.phone} · {p.order && TYPE_LABEL[p.order.type]}</div>
          <div className="row"><span>Expected</span><strong>{formatKobo(p.amount_expected_kobo)}</strong></div>
          {p.amount_received_kobo != null && <div className="row"><span>Received</span><strong>{formatKobo(p.amount_received_kobo)}</strong></div>}
          {p.transaction_ref && <div className="row"><span>Transaction ref</span><span>{p.transaction_ref}</span></div>}
          {p.payer_description && <div className="row"><span>Customer note</span><span>{p.payer_description}</span></div>}
          {p.rejection_reason && <div className="row"><span>Reason</span><span>{p.rejection_reason}</span></div>}
          <div className="muted">Submitted {formatDate(p.created_at)}</div>
          {p.payment_receipts.map((r) => <IonButton key={r.id} size="small" fill="outline" onClick={() => view(r.storage_path)}>View receipt</IonButton>)}
          {p.status === 'pending_verification' && (
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <IonButton color="success" onClick={() => approve(p)}>Approve</IonButton>
              <IonButton color="danger" fill="outline" onClick={() => reject(p)}>Reject</IonButton>
            </div>
          )}
        </div>
      ))}
    </Page>
  );
}
