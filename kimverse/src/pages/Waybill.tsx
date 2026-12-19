import { useState, type FormEvent } from 'react';
import { IonButton, IonInput, IonSelect, IonSelectOption, IonTextarea } from '@ionic/react';
import { useHistory } from 'react-router-dom';
import { Bullets, PriceTable, WhatsAppHelp } from '../components/ServiceInfo';
import { useAuth } from '../context/AuthContext';
import { FLYER_WAYBILL, WAYBILL_NOTES, WAYBILL_POLICY, waybillRows } from '../lib/flyer';
import Page from '../components/Page';
import { Loading } from '../components/States';
import { NIGERIAN_STATES } from '../lib/constants';
import { waybillTierFor } from '../lib/estimates';
import { errMsg, formatKobo } from '../lib/format';
import { useLoad } from '../lib/hooks';
import { createWaybillRequest } from '../services/orders';
import { listWaybillTiers } from '../services/pricing';

export default function Waybill() {
  const history = useHistory();
  const { session } = useAuth();
  const tiers = useLoad(() => listWaybillTiers(), []);
  const [f, setF] = useState({ state: '', city: '', recipientName: '', recipientPhone: '', weight: '', itemDetails: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: CustomEvent) => setF((s) => ({ ...s, [k]: String(e.detail.value ?? '') }));
  const kg = Number(f.weight);
  const tier = kg > 0 && tiers.data ? waybillTierFor(tiers.data, kg) : undefined;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!session) { history.push('/login', { from: '/waybill' }); return; }
    setBusy(true); setError(null);
    try {
      if (!f.state) throw new Error('Please choose a destination state.');
      if (!(kg > 0)) throw new Error('Please enter the package weight in kg.');
      history.replace(`/orders/${await createWaybillRequest({ state: f.state, city: f.city, recipientName: f.recipientName, recipientPhone: f.recipientPhone, weightKg: kg, itemDetails: f.itemDetails })}`);
    } catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  }

  return (
    <Page title="Nationwide Waybill" backHref="/services">
      <div className="panel">
        <h3>Waybill services from Calabar to anywhere</h3>
        <p className="muted" style={{ margin: 0 }}>We help you send packages to other states through trusted transport companies. We arrange the shipment, confirm the waybill details and keep you updated until it is dispatched.</p>
      </div>
      <PriceTable
        title="KIMVERSE coordination fee"
        head={['Package size / weight', 'KIMVERSE fee']}
        rows={tiers.data?.length ? waybillRows(tiers.data) : FLYER_WAYBILL}
        note="Transport charges are separate."
      />
      <Bullets title="Important" items={WAYBILL_NOTES} />
      {tiers.loading ? <Loading /> : (
        <form className="panel" onSubmit={submit}>
          <h3>Request a waybill</h3>
          <IonSelect label="Destination state" labelPlacement="stacked" fill="outline" value={f.state} onIonChange={(e) => setF((s) => ({ ...s, state: e.detail.value }))}>
            {NIGERIAN_STATES.map((s) => <IonSelectOption key={s} value={s}>{s}</IonSelectOption>)}
          </IonSelect>
          <IonInput className="ion-margin-top" label="City / town" labelPlacement="stacked" fill="outline" value={f.city} onIonInput={set('city')} />
          <IonInput className="ion-margin-top" label="Package weight (kg)" labelPlacement="stacked" fill="outline" type="number" inputMode="decimal" min="0" value={f.weight} onIonInput={set('weight')} required />
          {tier && (
            <p className="bank-box ion-margin-top">
              Estimated coordination fee ({tier.label}): <strong>{tier.min_fee_kobo === tier.max_fee_kobo ? formatKobo(tier.min_fee_kobo) : `${formatKobo(tier.min_fee_kobo)} – ${formatKobo(tier.max_fee_kobo)}`}</strong><br />
              <span className="muted">KIMVERSE confirms the exact amount before you pay.</span>
            </p>
          )}
          <IonInput className="ion-margin-top" label="Recipient name" labelPlacement="stacked" fill="outline" value={f.recipientName} onIonInput={set('recipientName')} required />
          <IonInput className="ion-margin-top" label="Recipient phone" labelPlacement="stacked" fill="outline" type="tel" value={f.recipientPhone} onIonInput={set('recipientPhone')} required />
          <IonTextarea className="ion-margin-top" label="Package contents" labelPlacement="stacked" fill="outline" value={f.itemDetails} onIonInput={set('itemDetails')} />
          {error && <p className="error">{error}</p>}
          <IonButton expand="block" type="submit" className="ion-margin-top" disabled={busy}>{busy ? 'Submitting…' : session ? 'Request waybill' : 'Sign in to request'}</IonButton>
        </form>
      )}
      <Bullets title="Payment policy" items={[WAYBILL_POLICY]} />
      <WhatsAppHelp text="Hello KIMVERSE, I want to send a package by waybill." />
    </Page>
  );
}
