import { useState, type FormEvent } from 'react';
import { IonButton, IonInput, IonSelect, IonSelectOption, IonTextarea } from '@ionic/react';
import { useHistory } from 'react-router-dom';
import { Bullets, PriceTable, Steps, WhatsAppHelp } from '../components/ServiceInfo';
import { useAuth } from '../context/AuthContext';
import { DELIVERY_HANDLES, DELIVERY_POLICY, DELIVERY_STEPS, FLYER_ZONES, PROMISE, zoneRows } from '../lib/flyer';
import Page from '../components/Page';
import { Loading } from '../components/States';
import { errMsg, formatKobo } from '../lib/format';
import { useLoad } from '../lib/hooks';
import { listZones } from '../services/pricing';
import { createDeliveryBooking } from '../services/orders';

export default function Delivery() {
  const history = useHistory();
  const { session } = useAuth();
  const zones = useLoad(() => listZones(), []);
  const [f, setF] = useState({ zoneId: '', pickup: '', destination: '', recipientName: '', recipientPhone: '', itemDetails: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: CustomEvent) => setF((s) => ({ ...s, [k]: String(e.detail.value ?? '') }));
  const zone = zones.data?.find((z) => z.id === f.zoneId);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!session) { history.push('/login', { from: '/delivery' }); return; }
    setBusy(true); setError(null);
    try {
      if (!f.zoneId) throw new Error('Please choose a delivery area.');
      history.replace(`/orders/${await createDeliveryBooking(f)}`);
    } catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  }

  return (
    <Page title="Local Delivery" backHref="/services">
      <div className="panel">
        <h3>Local pickup &amp; delivery within Calabar</h3>
        <p className="muted" style={{ margin: 0 }}>We collect and deliver packages from vendors, homes and businesses to your desired location across Calabar. Whether it is a personal item, business order or urgent document, KIMVERSE gets it to you safely and on time.</p>
      </div>
      <PriceTable
        title="Delivery prices (transport + service fee included)"
        head={['Delivery area', 'Price (estimated)']}
        rows={zones.data?.length ? zoneRows(zones.data) : FLYER_ZONES}
        note="Prices are estimates and may vary depending on distance, package size and transportation cost. You receive a final price quotation before payment."
      />
      <Steps steps={DELIVERY_STEPS} />

      {zones.loading ? <Loading /> : (
        <form className="panel" onSubmit={submit}>
          <h3>Book a delivery</h3>
          <IonSelect label="Delivery area" labelPlacement="stacked" fill="outline" value={f.zoneId} onIonChange={(e) => setF((s) => ({ ...s, zoneId: e.detail.value }))}>
            {zones.data?.map((z) => <IonSelectOption key={z.id} value={z.id}>{z.name}{z.examples ? ` (${z.examples})` : ''}</IonSelectOption>)}
          </IonSelect>
          {zone && (
            <p className="bank-box ion-margin-top">
              Estimated fee: <strong>{zone.requires_quote || zone.max_fee_kobo == null ? `from ${formatKobo(zone.min_fee_kobo)}` : zone.min_fee_kobo === zone.max_fee_kobo ? formatKobo(zone.min_fee_kobo) : `${formatKobo(zone.min_fee_kobo)} – ${formatKobo(zone.max_fee_kobo)}`}</strong><br />
              <span className="muted">{zone.requires_quote ? 'KIMVERSE will confirm the final price before you pay.' : 'You will see the confirmed amount on the next screen.'}</span>
            </p>
          )}
          <IonInput className="ion-margin-top" label="Pickup location" labelPlacement="stacked" fill="outline" value={f.pickup} onIonInput={set('pickup')} required />
          <IonInput className="ion-margin-top" label="Destination" labelPlacement="stacked" fill="outline" value={f.destination} onIonInput={set('destination')} required />
          <IonInput className="ion-margin-top" label="Recipient name" labelPlacement="stacked" fill="outline" value={f.recipientName} onIonInput={set('recipientName')} required />
          <IonInput className="ion-margin-top" label="Recipient phone" labelPlacement="stacked" fill="outline" type="tel" value={f.recipientPhone} onIonInput={set('recipientPhone')} required />
          <IonTextarea className="ion-margin-top" label="What are we delivering? (size, type)" labelPlacement="stacked" fill="outline" value={f.itemDetails} onIonInput={set('itemDetails')} />
          {error && <p className="error">{error}</p>}
          <IonButton expand="block" type="submit" className="ion-margin-top" disabled={busy}>{busy ? 'Booking…' : session ? 'Book delivery' : 'Sign in to book'}</IonButton>
        </form>
      )}

      <Bullets title="We handle" items={DELIVERY_HANDLES} />
      <Bullets title="Payment policy" items={DELIVERY_POLICY} />
      <Bullets title="Our promise" items={PROMISE} />
      <WhatsAppHelp text="Hello KIMVERSE, I need a local pickup/delivery in Calabar." />
    </Page>
  );
}
