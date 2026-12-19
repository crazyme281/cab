import { IonIcon } from '@ionic/react';
import { checkmark } from 'ionicons/icons';
import type { OrderStatus } from '../lib/types';

const STEPS = ['Placed', 'Paid', 'Processing', 'Shipped', 'Delivered'];
const DONE: Partial<Record<OrderStatus, number>> = {
  awaiting_quote: 1, awaiting_payment: 1, pending_verification: 1, payment_rejected: 1,
  processing: 3, ready_for_dispatch: 3, shipped: 4, delivered: 5,
};

export default function OrderProgress({ status }: { status: OrderStatus }) {
  if (status === 'cancelled') return null;
  const done = DONE[status] ?? 1;
  // "Paid" is complete as soon as the order reaches processing.
  return (
    <div className="steps">
      {STEPS.map((s, i) => (
        <div key={s} className={`step ${i < done ? 'done' : ''}`}>
          <div className="dot">{i < done && <IonIcon icon={checkmark} />}</div>
          {s}
        </div>
      ))}
    </div>
  );
}
