import { IonButton, IonItem, IonLabel, IonList } from '@ionic/react';
import { useHistory } from 'react-router-dom';
import Page from '../components/Page';
import { Empty, ErrorText, Loading } from '../components/States';
import { useNotifications } from '../context/NotificationsContext';
import { formatDate } from '../lib/format';
import { useLoad } from '../lib/hooks';
import { listNotifications, markAllRead, markRead } from '../services/notifications';

export default function Notifications() {
  const history = useHistory();
  const { refresh } = useNotifications();
  const { data, loading, error, reload } = useLoad(listNotifications, [], true);

  return (
    <Page title="Notifications" backHref="/account" end={<IonButton onClick={async () => { await markAllRead(); await refresh(); reload(); }}>Mark all read</IonButton>}>
      <ErrorText message={error} />
      {loading ? <Loading /> : !data?.length ? <Empty>No notifications yet.</Empty> : (
        <IonList inset>
          {data.map((n) => (
            <IonItem key={n.id} button detail={!!n.order_id} onClick={async () => { if (!n.read) { await markRead(n.id); await refresh(); } if (n.order_id) history.push(`/orders/${n.order_id}`); else reload(); }}>
              <IonLabel className="ion-text-wrap">
                <h3 style={{ fontWeight: n.read ? 400 : 700 }}>{n.title}</h3>
                <p>{n.body}</p>
                <p className="muted">{formatDate(n.created_at)}</p>
              </IonLabel>
            </IonItem>
          ))}
        </IonList>
      )}
    </Page>
  );
}
