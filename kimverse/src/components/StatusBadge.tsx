import { IonBadge } from '@ionic/react';
import { STATUS } from '../lib/format';
import type { OrderStatus } from '../lib/types';

export default function StatusBadge({ status, slot }: { status: OrderStatus; slot?: string }) {
  const s = STATUS[status];
  return <IonBadge color={s.color} slot={slot}>{s.label}</IonBadge>;
}
