import { IonItem, IonLabel, IonList } from '@ionic/react';
import Page from '../../components/Page';
import { Empty, ErrorText, Loading } from '../../components/States';
import { formatDate } from '../../lib/format';
import { useLoad } from '../../lib/hooks';
import { listCustomers } from '../../services/admin';

export default function AdminCustomers() {
  const { data, loading, error } = useLoad(listCustomers, [], true);
  return (
    <Page title="Customers" menu>
      <ErrorText message={error} />
      {loading ? <Loading /> : !data?.length ? <Empty>No customers yet.</Empty> : (
        <IonList inset>
          {data.map((c) => (
            <IonItem key={c.id}><IonLabel><h2>{c.full_name || 'Unnamed'}</h2><p>{c.phone || 'No phone'} · Joined {formatDate(c.created_at)}</p></IonLabel></IonItem>
          ))}
        </IonList>
      )}
    </Page>
  );
}
