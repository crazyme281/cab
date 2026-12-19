import { IonCard, IonCardContent, IonCardHeader, IonCardTitle, IonIcon } from '@ionic/react';
import { bagHandleOutline, bicycleOutline, cubeOutline } from 'ionicons/icons';
import Page from '../components/Page';

const ITEMS = [
  { href: '/delivery', icon: bicycleOutline, title: 'Local Pickup & Delivery', text: 'We collect and deliver within Calabar. Full payment before dispatch.' },
  { href: '/waybill', icon: cubeOutline, title: 'Nationwide Waybill', text: 'Send packages from Calabar to any state. Pay our coordination fee before dispatch; transport charges go directly to the transport company.' },
  { href: '/temu', icon: bagHandleOutline, title: 'Temu Shopping Concierge', text: 'Send us Temu links or screenshots. We source, quote and handle the rest.' },
];

export default function Services() {
  return (
    <Page title="Services">
      {ITEMS.map((s) => (
        <IonCard key={s.href} routerLink={s.href} button>
          <IonCardHeader><IonCardTitle><IonIcon icon={s.icon} color="primary" /> {s.title}</IonCardTitle></IonCardHeader>
          <IonCardContent>{s.text}</IonCardContent>
        </IonCard>
      ))}
    </Page>
  );
}
