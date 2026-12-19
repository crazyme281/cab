import { useState } from 'react';
import { IonItem, IonLabel, IonList, IonSearchbar, IonSelect, IonSelectOption } from '@ionic/react';
import Page from '../../components/Page';
import StatusBadge from '../../components/StatusBadge';
import { Empty, ErrorText, Loading } from '../../components/States';
import { formatDate, formatKobo, STATUS, TYPE_LABEL } from '../../lib/format';
import { useDebounced, useLoad } from '../../lib/hooks';
import type { OrderStatus, OrderType } from '../../lib/types';
import { listAllOrders } from '../../services/admin';

export default function AdminOrders() {
  const [status, setStatus] = useState<OrderStatus | ''>('');
  const [type, setType] = useState<OrderType | ''>('');
  const [search, setSearch] = useState('');
  const q = useDebounced(search, 300);
  const { data, loading, error } = useLoad(() => listAllOrders({ status: status || undefined, type: type || undefined, search: q }), [status, type, q], true);

  return (
    <Page title="Orders & Requests" menu>
      <IonSearchbar placeholder="Search by reference (KV-…)" value={search} onIonInput={(e) => setSearch(String(e.detail.value ?? ''))} />
      <div className="inline-fields ion-padding-horizontal">
        <IonSelect label="Status" labelPlacement="stacked" fill="outline" value={status} onIonChange={(e) => setStatus(e.detail.value)}>
          <IonSelectOption value="">All</IonSelectOption>
          {(Object.keys(STATUS) as OrderStatus[]).map((s) => <IonSelectOption key={s} value={s}>{STATUS[s].label}</IonSelectOption>)}
        </IonSelect>
        <IonSelect label="Service" labelPlacement="stacked" fill="outline" value={type} onIonChange={(e) => setType(e.detail.value)}>
          <IonSelectOption value="">All</IonSelectOption>
          {(Object.keys(TYPE_LABEL) as OrderType[]).map((t) => <IonSelectOption key={t} value={t}>{TYPE_LABEL[t]}</IonSelectOption>)}
        </IonSelect>
      </div>
      <ErrorText message={error} />
      {loading ? <Loading /> : !data?.length ? <Empty>No orders match.</Empty> : (
        <IonList inset>
          {data.map((o) => (
            <IonItem key={o.id} routerLink={`/admin/orders/${o.id}`} detail>
              <IonLabel>
                <h2>{o.reference} · {o.profile?.full_name ?? 'Customer'}</h2>
                <p>{TYPE_LABEL[o.type]} · {formatDate(o.created_at)}</p>
                <p><strong>{o.total_kobo != null ? formatKobo(o.total_kobo) : 'Needs quotation'}</strong></p>
              </IonLabel>
              <StatusBadge status={o.status} slot="end" />
            </IonItem>
          ))}
        </IonList>
      )}
    </Page>
  );
}
