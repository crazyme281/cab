import { IonItem, IonLabel, IonList } from '@ionic/react';
import Page from '../../components/Page';
import { Empty, ErrorText, Loading } from '../../components/States';
import { formatDate } from '../../lib/format';
import { useLoad } from '../../lib/hooks';
import { listAudit } from '../../services/admin';

export default function AdminAudit() {
  const { data, loading, error } = useLoad(listAudit, [], true);
  return (
    <Page title="Audit Log" menu>
      <ErrorText message={error} />
      {loading ? <Loading /> : !data?.length ? <Empty>No activity recorded.</Empty> : (
        <IonList inset>
          {data.map((a) => (
            <IonItem key={a.id}>
              <IonLabel className="ion-text-wrap">
                <h3>{a.action.replace(/_/g, ' ')} · {a.entity}</h3>
                <p>{formatDate(a.created_at)}</p>
                <p className="muted" style={{ wordBreak: 'break-all' }}>{JSON.stringify(a.details)}</p>
              </IonLabel>
            </IonItem>
          ))}
        </IonList>
      )}
    </Page>
  );
}
