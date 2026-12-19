import { IonItem, IonLabel, IonList } from '@ionic/react';
import Page from '../components/Page';
import StatusBadge from '../components/StatusBadge';
import { Empty, ErrorText, Loading } from '../components/States';
import { formatDate, formatKobo, TYPE_LABEL } from '../lib/format';
import { useLoad } from '../lib/hooks';
import { listMyOrders } from '../services/orders';

export default function Orders() {
  const { data, loading, error } = useLoad(listMyOrders, [], true);
  return (
    <Page title="My Orders" backHref="/account">
      <ErrorText message={error} />
      {loading ? <Loading /> : !data?.length ? <Empty>No orders yet.</Empty> : (
        <IonList inset>
          {data.map((o) => (
            <IonItem key={o.id} routerLink={`/orders/${o.id}`} detail>
              <IonLabel>
                <h2>{o.reference}</h2>
                <p>{TYPE_LABEL[o.type]} · {formatDate(o.created_at)}</p>
                <p><strong>{o.total_kobo != null ? formatKobo(o.total_kobo) : 'Quotation pending'}</strong></p>
              </IonLabel>
              <StatusBadge status={o.status} slot="end" />
            </IonItem>
          ))}
        </IonList>
      )}
    </Page>
  );
}
