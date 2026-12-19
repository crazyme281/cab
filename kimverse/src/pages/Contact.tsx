import { IonButton, IonIcon } from '@ionic/react';
import { callOutline, logoTiktok, logoWhatsapp } from 'ionicons/icons';
import Page from '../components/Page';
import { BRAND } from '../lib/constants';

export default function Contact() {
  return (
    <Page title="Contact Us" backHref="/account">
      <div className="panel">
        <h3>We're here to help</h3>
        <p className="muted">Based at {BRAND.base}</p>
        <IonButton expand="block" color="success" href={`https://wa.me/${BRAND.whatsappIntl}`} target="_blank" rel="noopener"><IonIcon slot="start" icon={logoWhatsapp} />Chat on WhatsApp</IonButton>
        <IonButton expand="block" fill="outline" href={`tel:${BRAND.whatsappDisplay}`}><IonIcon slot="start" icon={callOutline} />{BRAND.whatsappDisplay}</IonButton>
        <IonButton expand="block" fill="outline" href="https://www.tiktok.com/@kimverse" target="_blank" rel="noopener"><IonIcon slot="start" icon={logoTiktok} />TikTok {BRAND.social}</IonButton>
      </div>
    </Page>
  );
}
