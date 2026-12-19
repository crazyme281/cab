import { IonBadge, IonButton, IonCard, IonIcon } from '@ionic/react';
import { airplaneOutline, bagHandleOutline, bicycleOutline, notificationsOutline } from 'ionicons/icons';
import Page from '../components/Page';
import ProductCard from '../components/ProductCard';
import { Loading } from '../components/States';
import { useNotifications } from '../context/NotificationsContext';
import { useAuth } from '../context/AuthContext';
import { useLoad } from '../lib/hooks';
import { BRAND } from '../lib/constants';
import { listProducts } from '../services/catalog';

const SERVICES = [
  { href: '/shop', title: 'Gadget Accessories', text: 'Phone & iPad cases', img: '/assets/shop.jpg' },
  { href: '/delivery', title: 'Local Delivery', text: 'Pickup & delivery in Calabar', img: '/assets/delivery.jpg' },
  { href: '/waybill', title: 'Nationwide Waybill', text: 'Ship from Calabar anywhere', img: '/assets/waybill.jpg' },
  { href: '/temu', title: 'Temu Concierge', text: 'We source it for you', icon: bagHandleOutline },
];

export default function Home() {
  const { unread } = useNotifications();
  const { session } = useAuth();
  const featured = useLoad(() => listProducts({ limit: 6 }), [], true);

  return (
    <Page
      title={BRAND.name}
      end={
        <IonButton routerLink={session ? '/notifications' : '/login'}>
          <IonIcon slot="icon-only" icon={notificationsOutline} />
          {unread > 0 && <IonBadge color="danger" style={{ position: 'absolute', top: 2, right: 2 }}>{unread}</IonBadge>}
        </IonButton>
      }
    >
      <div className="hero">
        <img src="/assets/logo.jpg" alt="KIMVERSE logo" />
        <p>{BRAND.tagline}</p>
        <IonButton routerLink="/shop" shape="round">Shop accessories</IonButton>
        {!session && <IonButton routerLink="/login" fill="outline" shape="round">Sign in</IonButton>}
      </div>

      <h2 className="section-title">Our services</h2>
      <div className="grid">
        {SERVICES.map((s) => (
          <IonCard key={s.href} className="service-card" routerLink={s.href} button>
            {s.img ? <img src={s.img} alt={s.title} /> : <div className="ph"><IonIcon icon={s.icon ?? airplaneOutline} /></div>}
            <h3>{s.title}</h3>
            <p>{s.text}</p>
          </IonCard>
        ))}
      </div>

      <h2 className="section-title">New arrivals</h2>
      {featured.loading ? <Loading /> : (
        <div className="grid">{featured.data?.map((p) => <ProductCard key={p.id} product={p} />)}</div>
      )}
      {!featured.loading && !featured.data?.length && <p className="muted ion-text-center">Products are coming soon <IonIcon icon={bicycleOutline} /></p>}
    </Page>
  );
}
