import { useState } from 'react';
import { IonButton, IonInput, IonSelect, IonSelectOption, IonTextarea, useIonToast } from '@ionic/react';
import type { RouteComponentProps } from 'react-router-dom';
import NairaInput from '../../components/NairaInput';
import Page from '../../components/Page';
import StatusBadge from '../../components/StatusBadge';
import { ErrorText, Loading } from '../../components/States';
import { OrderBody } from '../OrderDetail';
import { errMsg, formatDate, formatKobo, STATUS, TYPE_LABEL } from '../../lib/format';
import { useLoad } from '../../lib/hooks';
import type { OrderStatus } from '../../lib/types';
import { getAdminOrder, setQuote, updateOrderStatus, updateWaybillInfo } from '../../services/admin';
import { getReceiptUrl } from '../../services/payments';

const NEXT: OrderStatus[] = ['processing', 'ready_for_dispatch', 'shipped', 'delivered', 'cancelled'];

export default function AdminOrderDetail({ match }: RouteComponentProps<{ id: string }>) {
  const { id } = match.params;
  const { data: o, loading, error, reload } = useLoad(() => getAdminOrder(id), [id], true);
  const [toast] = useIonToast();
  const [quote, setQuoteKobo] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [status, setStatus] = useState<OrderStatus | ''>('');
  const [company, setCompany] = useState<string | null>(null);
  const [wbNo, setWbNo] = useState<string | null>(null);

  const run = async (fn: () => Promise<void>, ok: string) => {
    try { await fn(); await toast({ message: ok, duration: 2000, color: 'success' }); reload(); }
    catch (e) { await toast({ message: errMsg(e), duration: 4000, color: 'danger' }); }
  };

  if (loading && !o) return <Page title="Order" backHref="/admin/orders"><Loading /></Page>;
  if (!o) return <Page title="Order" backHref="/admin/orders"><ErrorText message={error ?? 'Not found'} /></Page>;

  const suggestion = o.temu_requests?.sourcing_fee_kobo ?? o.waybill_requests?.suggested_fee_kobo ?? o.total_kobo ?? null;
  const canQuote = o.type !== 'shop' && (o.status === 'awaiting_quote' || o.status === 'awaiting_payment');

  return (
    <Page title={o.reference} backHref="/admin/orders">
      <div className="panel">
        <div className="row"><strong>{TYPE_LABEL[o.type]}</strong><StatusBadge status={o.status} /></div>
        <div className="muted">{o.profile?.full_name} · {o.profile?.phone}</div>
        <div className="muted">Placed {formatDate(o.created_at)}</div>
        {o.notes && <p>Customer notes: {o.notes}</p>}
      </div>

      <OrderBody order={o} />

      {canQuote && (
        <div className="panel">
          <h3>Confirm quotation</h3>
          <p className="muted">
            {o.type === 'temu' && 'Total = cost of products + sourcing fee + any shipping/customs you are billing now. '}
            {o.type === 'waybill' && 'Total = KIMVERSE coordination fee (transport charges are paid by the customer to the transport company). '}
            Suggested: {formatKobo(suggestion)}. The customer is notified and can then pay.
          </p>
          <NairaInput label="Final total (₦)" kobo={quote ?? suggestion} onChange={setQuoteKobo} />
          <IonTextarea className="ion-margin-top" label="Note to customer (optional)" labelPlacement="stacked" fill="outline" value={note} onIonInput={(e) => setNote(String(e.detail.value ?? ''))} />
          <IonButton expand="block" className="ion-margin-top" onClick={() => run(() => setQuote(o.id, (quote ?? suggestion) ?? 0, note), 'Quotation sent')}>Send quotation</IonButton>
        </div>
      )}

      {o.payments.length > 0 && (
        <div className="panel"><h3>Payments</h3>
          {o.payments.map((p) => (
            <div key={p.id} style={{ marginBottom: 8 }}>
              <div className="row"><span>{formatDate(p.created_at)}</span><strong>{p.status.replace('_', ' ')}</strong></div>
              <div className="row"><span>Expected</span><span>{formatKobo(p.amount_expected_kobo)}</span></div>
              {p.rejection_reason && <div className="muted">Reason: {p.rejection_reason}</div>}
              {p.payment_receipts.map((r) => (
                <IonButton key={r.id} size="small" fill="outline" onClick={async () => window.open(await getReceiptUrl(r.storage_path), '_blank', 'noopener')}>View receipt</IonButton>
              ))}
            </div>
          ))}
          <p className="muted">Approve or reject receipts in Payment Verification.</p>
        </div>
      )}

      <div className="panel">
        <h3>Update progress</h3>
        <p className="muted">Processing and later stages require an approved payment (enforced by the server).</p>
        <IonSelect label="New status" labelPlacement="stacked" fill="outline" value={status} onIonChange={(e) => setStatus(e.detail.value)}>
          {NEXT.map((s) => <IonSelectOption key={s} value={s}>{STATUS[s].label}</IonSelectOption>)}
        </IonSelect>
        <IonButton expand="block" className="ion-margin-top" disabled={!status} onClick={() => run(() => updateOrderStatus(o.id, status as OrderStatus), 'Status updated')}>Update status</IonButton>
      </div>

      {o.waybill_requests && (
        <div className="panel">
          <h3>Dispatch information</h3>
          <IonInput label="Transport company" labelPlacement="stacked" fill="outline" value={company ?? o.waybill_requests.transport_company ?? ''} onIonInput={(e) => setCompany(String(e.detail.value ?? ''))} />
          <IonInput className="ion-margin-top" label="Waybill number" labelPlacement="stacked" fill="outline" value={wbNo ?? o.waybill_requests.waybill_number ?? ''} onIonInput={(e) => setWbNo(String(e.detail.value ?? ''))} />
          <IonButton expand="block" className="ion-margin-top" onClick={() => run(() => updateWaybillInfo(o.id, company ?? o.waybill_requests?.transport_company ?? '', wbNo ?? o.waybill_requests?.waybill_number ?? ''), 'Saved')}>Save dispatch info</IonButton>
        </div>
      )}
    </Page>
  );
}
