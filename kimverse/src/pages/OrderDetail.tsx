import { useState } from 'react';
import { IonButton, IonInput, IonTextarea } from '@ionic/react';
import type { RouteComponentProps } from 'react-router-dom';
import Page from '../components/Page';
import BankDetails from '../components/BankDetails';
import OrderProgress from '../components/OrderProgress';
import StatusBadge from '../components/StatusBadge';
import { ErrorText, Loading } from '../components/States';
import { useAuth } from '../context/AuthContext';
import { errMsg, formatDate, formatKobo, TYPE_LABEL } from '../lib/format';
import { useLoad } from '../lib/hooks';
import { getOrder } from '../services/orders';
import { submitReceipt } from '../services/payments';
import { RECEIPT_TYPES } from '../lib/constants';

export function OrderBody({ order }: { order: Awaited<ReturnType<typeof getOrder>> }) {
  const d = order.delivery_bookings, w = order.waybill_requests, t = order.temu_requests;
  return (
    <>
      {d && (
        <div className="panel"><h3>Delivery details</h3>
          <div className="row"><span>Zone</span><span>{d.zone_name}</span></div>
          <div className="row"><span>Pickup</span><span>{d.pickup_location}</span></div>
          <div className="row"><span>Destination</span><span>{d.destination}</span></div>
          <div className="row"><span>Recipient</span><span>{d.recipient_name} · {d.recipient_phone}</span></div>
          {d.item_details && <div className="row"><span>Items</span><span>{d.item_details}</span></div>}
        </div>
      )}
      {w && (
        <div className="panel"><h3>Waybill details</h3>
          <div className="row"><span>To</span><span>{[w.destination_city, w.destination_state].filter(Boolean).join(', ')}</span></div>
          <div className="row"><span>Recipient</span><span>{w.recipient_name} · {w.recipient_phone}</span></div>
          <div className="row"><span>Weight</span><span>{w.weight_kg} kg</span></div>
          {w.item_details && <div className="row"><span>Items</span><span>{w.item_details}</span></div>}
          {w.transport_company && <div className="row"><span>Transport company</span><span>{w.transport_company}</span></div>}
          {w.waybill_number && <div className="row"><span>Waybill number</span><span>{w.waybill_number}</span></div>}
        </div>
      )}
      {t && (
        <div className="panel"><h3>Temu request</h3>
          <div className="row"><span>Items counted</span><span>{t.item_count}</span></div>
          <div className="row"><span>Sourcing fee</span><span>{t.sourcing_fee_kobo != null ? formatKobo(t.sourcing_fee_kobo) : 'Custom quotation'}</span></div>
          {t.items.map((it, i) => (
            <div className="row" key={i}><span style={{ wordBreak: 'break-all' }}>{it.link || 'Screenshot only'}</span><span>× {it.quantity}</span></div>
          ))}
        </div>
      )}
      {order.order_items.length > 0 && (
        <div className="panel"><h3>Items</h3>
          {order.order_items.map((i) => (
            <div className="row" key={i.id}><span>{i.quantity} × {i.product_name} <span className="muted">({i.variant_label})</span></span><span>{formatKobo(i.unit_price_kobo * i.quantity)}</span></div>
          ))}
        </div>
      )}
      <div className="panel"><h3>Charges</h3>
        {order.subtotal_kobo > 0 && <div className="row"><span>Items</span><span>{formatKobo(order.subtotal_kobo)}</span></div>}
        {order.type !== 'shop' && order.total_kobo != null && <div className="row"><span>Service charge</span><span>{formatKobo(order.fee_kobo)}</span></div>}
        <div className="row total"><span>Total</span><span>{order.total_kobo != null ? formatKobo(order.total_kobo) : 'Awaiting quotation'}</span></div>
        {order.quote_note && <p className="muted">Note from KIMVERSE: {order.quote_note}</p>}
      </div>
    </>
  );
}

export default function OrderDetail({ match }: RouteComponentProps<{ id: string }>) {
  const { id } = match.params;
  const { session } = useAuth();
  const { data: order, loading, error, reload } = useLoad(() => getOrder(id), [id], true);
  const [file, setFile] = useState<File | null>(null);
  const [desc, setDesc] = useState('');
  const [ref, setRef] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  if (loading && !order) return <Page title="Order" backHref="/orders"><Loading /></Page>;
  if (!order) return <Page title="Order" backHref="/orders"><ErrorText message={error ?? 'Order not found.'} /></Page>;

  const canPay = (order.status === 'awaiting_payment' || order.status === 'payment_rejected') && order.total_kobo != null;
  const lastRejected = order.payments.find((p) => p.status === 'rejected');

  async function send() {
    if (!file || !session || !order) { setFormError('Please choose your transfer receipt.'); return; }
    setBusy(true); setFormError(null);
    try {
      await submitReceipt({ orderId: order.id, userId: session.user.id, file, description: desc.trim(), transactionRef: ref.trim() });
      setFile(null); setDesc(''); setRef('');
      reload();
    } catch (e) { setFormError(errMsg(e)); } finally { setBusy(false); }
  }

  return (
    <Page title={order.reference} backHref="/orders">
      <div className="panel">
        <div className="row"><strong>{TYPE_LABEL[order.type]}</strong><StatusBadge status={order.status} /></div>
        <div className="muted">Placed {formatDate(order.created_at)}</div>
        <OrderProgress status={order.status} />
      </div>

      {order.status === 'awaiting_quote' && (
        <div className="panel"><h3>We're preparing your quotation</h3><p className="muted">KIMVERSE will confirm the final amount and notify you. You can pay once the quotation is ready.</p></div>
      )}
      {order.status === 'pending_verification' && (
        <div className="panel"><h3>Receipt received</h3><p className="muted">Your payment is <strong>not confirmed yet</strong>. We will verify the credit in our bank account and notify you.</p></div>
      )}
      {order.status === 'payment_rejected' && lastRejected && (
        <div className="panel"><h3 style={{ color: 'var(--ion-color-danger)' }}>Payment could not be verified</h3><p>{lastRejected.rejection_reason}</p><p className="muted">Please upload a valid receipt below.</p></div>
      )}

      <OrderBody order={order} />

      {canPay && (
        <div className="panel">
          <h3>Pay by bank transfer</h3>
          <BankDetails amountKobo={order.total_kobo!} />
          <h3 style={{ marginTop: 16 }}>Upload your receipt</h3>
          <input type="file" accept={RECEIPT_TYPES.join(',')} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          <IonInput className="ion-margin-top" label="Transaction reference (optional)" labelPlacement="stacked" fill="outline" value={ref} onIonInput={(e) => setRef(String(e.detail.value ?? ''))} />
          <IonTextarea className="ion-margin-top" label="Payment description (optional)" labelPlacement="stacked" fill="outline" value={desc} onIonInput={(e) => setDesc(String(e.detail.value ?? ''))} />
          {formError && <p className="error">{formError}</p>}
          <IonButton expand="block" className="ion-margin-top" disabled={busy} onClick={send}>{busy ? 'Submitting…' : 'Submit receipt'}</IonButton>
        </div>
      )}
    </Page>
  );
}
