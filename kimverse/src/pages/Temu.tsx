import { useState } from 'react';
import { IonButton, IonIcon, IonInput } from '@ionic/react';
import { addOutline, trashOutline } from 'ionicons/icons';
import { useHistory } from 'react-router-dom';
import { Bullets, PriceTable, Steps, WhatsAppHelp } from '../components/ServiceInfo';
import { FLYER_TEMU, TEMU_NOTES, TEMU_STEPS, temuRows } from '../lib/flyer';
import Page from '../components/Page';
import { useAuth } from '../context/AuthContext';
import { temuFeeFor } from '../lib/estimates';
import { errMsg, formatKobo } from '../lib/format';
import { useLoad } from '../lib/hooks';
import type { TemuItem } from '../lib/types';
import { createTemuRequest } from '../services/orders';
import { uploadTemuScreenshot } from '../services/payments';
import { listTemuTiers } from '../services/pricing';

interface Draft { link: string; quantity: string; note: string; file: File | null }
const blank = (): Draft => ({ link: '', quantity: '1', note: '', file: null });

export default function Temu() {
  const history = useHistory();
  const { session } = useAuth();
  const tiers = useLoad(() => listTemuTiers(), []);
  const [items, setItems] = useState<Draft[]>([blank()]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const patch = (i: number, p: Partial<Draft>) => setItems((a) => a.map((x, j) => (j === i ? { ...x, ...p } : x)));

  const count = items.reduce((n, x) => n + Math.max(1, Math.floor(Number(x.quantity) || 1)), 0);
  const est = tiers.data ? temuFeeFor(tiers.data, count) : null;

  async function submit() {
    if (!session) { history.push('/login', { from: '/temu' }); return; }
    setBusy(true); setError(null);
    try {
      const payload: TemuItem[] = [];
      for (const [i, d] of items.entries()) {
        if (!d.link.trim() && !d.file) throw new Error(`Item ${i + 1}: add a Temu link or a screenshot.`);
        payload.push({
          link: d.link.trim(), quantity: Math.max(1, Math.floor(Number(d.quantity) || 1)), note: d.note.trim() || undefined,
          screenshot_path: d.file ? await uploadTemuScreenshot(session.user.id, d.file) : undefined,
        });
      }
      history.replace(`/orders/${await createTemuRequest(payload)}`);
    } catch (e) { setError(errMsg(e)); } finally { setBusy(false); }
  }

  return (
    <Page title="Temu Concierge" backHref="/services">
      <Steps steps={TEMU_STEPS} />
      <PriceTable title="Temu sourcing fees" head={['Number of items sourced', 'Sourcing fee']} rows={tiers.data?.length ? temuRows(tiers.data) : FLYER_TEMU} />
      <Bullets title="Important" items={TEMU_NOTES} />

      {items.map((d, i) => (
        <div className="panel" key={i}>
          <div className="row"><strong>Item {i + 1}</strong>{items.length > 1 && <IonButton size="small" fill="clear" color="danger" onClick={() => setItems((a) => a.filter((_, j) => j !== i))}><IonIcon slot="icon-only" icon={trashOutline} /></IonButton>}</div>
          <IonInput label="Temu product link" labelPlacement="stacked" fill="outline" type="url" value={d.link} onIonInput={(e) => patch(i, { link: String(e.detail.value ?? '') })} />
          <p className="muted" style={{ margin: '8px 0 4px' }}>…or upload a screenshot</p>
          <input type="file" accept="image/*" onChange={(e) => patch(i, { file: e.target.files?.[0] ?? null })} />
          <div className="inline-fields ion-margin-top">
            <IonInput label="Quantity" labelPlacement="stacked" fill="outline" type="number" min="1" value={d.quantity} onIonInput={(e) => patch(i, { quantity: String(e.detail.value ?? '1') })} />
            <IonInput label="Size / colour / note" labelPlacement="stacked" fill="outline" value={d.note} onIonInput={(e) => patch(i, { note: String(e.detail.value ?? '') })} />
          </div>
        </div>
      ))}

      <div className="panel">
        <IonButton fill="outline" expand="block" onClick={() => setItems((a) => [...a, blank()])}><IonIcon slot="start" icon={addOutline} />Add another item</IonButton>
        <div className="row total"><span>Items counted</span><span>{count}</span></div>
        <div className="row"><span>Estimated sourcing fee</span><strong>{est?.custom ? 'Custom quotation' : formatKobo(est?.fee)}</strong></div>
        <p className="muted">The sourcing fee is separate from the cost of the products. KIMVERSE sends you a final quotation to approve before you pay.</p>
        {error && <p className="error">{error}</p>}
        <IonButton expand="block" disabled={busy} onClick={submit}>{busy ? 'Submitting…' : session ? 'Submit request' : 'Sign in to submit'}</IonButton>
      </div>
      <WhatsAppHelp text="Hello KIMVERSE, I want you to source items from Temu for me." />
    </Page>
  );
}
