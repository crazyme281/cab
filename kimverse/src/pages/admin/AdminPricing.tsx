import { useState } from 'react';
import { IonButton, IonIcon, IonInput, IonToggle, useIonToast } from '@ionic/react';
import { addOutline } from 'ionicons/icons';
import NairaInput, { NumField } from '../../components/NairaInput';
import Page from '../../components/Page';
import { ErrorText, Loading } from '../../components/States';
import { errMsg } from '../../lib/format';
import { useLoad } from '../../lib/hooks';
import { supabase } from '../../lib/supabase';
import type { PricingZone, TemuTier, WaybillTier } from '../../lib/types';
import { listTemuTiers, listWaybillTiers, listZones } from '../../services/pricing';

/** Shared save handler: updates one row, reports result. Price history is written by a DB trigger. */
function useRowSave(table: string, id: string, onDone: () => void) {
  const [toast] = useIonToast();
  const [busy, setBusy] = useState(false);
  const save = async (patch: Record<string, unknown>) => {
    setBusy(true);
    try {
      const { error } = await supabase.from(table).update(patch).eq('id', id);
      if (error) throw error;
      await toast({ message: 'Saved', duration: 1200, color: 'success' });
      onDone();
    } catch (e) { await toast({ message: errMsg(e), duration: 4000, color: 'danger' }); } finally { setBusy(false); }
  };
  return { save, busy };
}

function ZoneRow({ z, reload }: { z: PricingZone; reload: () => void }) {
  const [f, setF] = useState(z);
  const { save, busy } = useRowSave('pricing_zones', z.id, reload);
  return (
    <div className="panel">
      <IonInput label="Delivery area" labelPlacement="stacked" fill="outline" value={f.name} onIonInput={(e) => setF({ ...f, name: String(e.detail.value ?? '') })} />
      <IonInput className="ion-margin-top" label="Examples" labelPlacement="stacked" fill="outline" value={f.examples ?? ''} onIonInput={(e) => setF({ ...f, examples: String(e.detail.value ?? '') })} />
      <div className="inline-fields ion-margin-top">
        <NairaInput label="Minimum fee (₦)" kobo={f.min_fee_kobo} onChange={(k) => setF({ ...f, min_fee_kobo: k ?? 0 })} />
        <NairaInput label="Maximum fee (₦)" kobo={f.max_fee_kobo} onChange={(k) => setF({ ...f, max_fee_kobo: k })} placeholder="Admin sets" />
        <IonInput label="Effective from" labelPlacement="stacked" fill="outline" type="date" value={f.effective_from} onIonInput={(e) => setF({ ...f, effective_from: String(e.detail.value ?? f.effective_from) })} />
      </div>
      <IonToggle style={{ display: "block" }} className="ion-margin-top" checked={f.requires_quote} onIonChange={(e) => setF({ ...f, requires_quote: e.detail.checked })}>Requires admin quotation</IonToggle>
      <IonToggle style={{ display: "block", marginTop: 8 }} checked={f.active} onIonChange={(e) => setF({ ...f, active: e.detail.checked })}>Active</IonToggle>
      <IonButton className="ion-margin-top" disabled={busy} onClick={() => save({ name: f.name, examples: f.examples || null, min_fee_kobo: f.min_fee_kobo, max_fee_kobo: f.max_fee_kobo, requires_quote: f.requires_quote, active: f.active, effective_from: f.effective_from })}>Save</IonButton>
    </div>
  );
}

function WaybillRow({ t, reload }: { t: WaybillTier; reload: () => void }) {
  const [f, setF] = useState(t);
  const { save, busy } = useRowSave('waybill_fee_tiers', t.id, reload);
  return (
    <div className="panel">
      <IonInput label="Label" labelPlacement="stacked" fill="outline" value={f.label} onIonInput={(e) => setF({ ...f, label: String(e.detail.value ?? '') })} />
      <div className="inline-fields ion-margin-top">
        <NumField label="Over (kg)" value={f.min_kg} onChange={(v) => setF({ ...f, min_kg: v ?? 0 })} />
        <NumField label="Up to (kg, blank = no limit)" value={f.max_kg} onChange={(v) => setF({ ...f, max_kg: v })} />
        <NairaInput label="Min fee (₦)" kobo={f.min_fee_kobo} onChange={(k) => setF({ ...f, min_fee_kobo: k ?? 0 })} />
        <NairaInput label="Max fee (₦)" kobo={f.max_fee_kobo} onChange={(k) => setF({ ...f, max_fee_kobo: k ?? 0 })} />
      </div>
      <IonToggle style={{ display: "block" }} className="ion-margin-top" checked={f.active} onIonChange={(e) => setF({ ...f, active: e.detail.checked })}>Active</IonToggle>
      <IonButton className="ion-margin-top" disabled={busy} onClick={() => save({ label: f.label, min_kg: f.min_kg, max_kg: f.max_kg, min_fee_kobo: f.min_fee_kobo, max_fee_kobo: f.max_fee_kobo, active: f.active })}>Save</IonButton>
    </div>
  );
}

function TemuRow({ t, reload }: { t: TemuTier; reload: () => void }) {
  const [f, setF] = useState(t);
  const { save, busy } = useRowSave('temu_fee_tiers', t.id, reload);
  return (
    <div className="panel">
      <div className="inline-fields">
        <NumField label="From (items)" value={f.min_items} onChange={(v) => setF({ ...f, min_items: v ?? 1 })} />
        <NumField label="To (blank = no limit)" value={f.max_items} onChange={(v) => setF({ ...f, max_items: v })} />
        <NairaInput label="Sourcing fee (₦)" kobo={f.fee_kobo} onChange={(k) => setF({ ...f, fee_kobo: k })} placeholder="Blank = custom quotation" />
      </div>
      <IonToggle style={{ display: "block" }} className="ion-margin-top" checked={f.active} onIonChange={(e) => setF({ ...f, active: e.detail.checked })}>Active</IonToggle>
      <IonButton className="ion-margin-top" disabled={busy} onClick={() => save({ min_items: f.min_items, max_items: f.max_items, fee_kobo: f.fee_kobo, active: f.active })}>Save</IonButton>
    </div>
  );
}

export default function AdminPricing() {
  const zones = useLoad(() => listZones(true), [], true);
  const wb = useLoad(() => listWaybillTiers(true), [], true);
  const temu = useLoad(() => listTemuTiers(true), [], true);
  const [toast] = useIonToast();

  const add = async (table: string, row: Record<string, unknown>, reload: () => void) => {
    const { error } = await supabase.from(table).insert(row);
    if (error) await toast({ message: errMsg(error), duration: 4000, color: 'danger' }); else reload();
  };

  return (
    <Page title="Pricing" menu>
      <p className="muted ion-padding-horizontal">Changes apply to <strong>new</strong> bookings. Quotations already confirmed for existing orders are never changed. Deactivate a row instead of deleting it.</p>
      <ErrorText message={zones.error ?? wb.error ?? temu.error} />

      <h2 className="section-title">Local delivery zones</h2>
      {zones.loading ? <Loading /> : zones.data?.map((z) => <ZoneRow key={z.id + z.name} z={z} reload={zones.reload} />)}
      <div className="ion-padding-horizontal"><IonButton fill="outline" onClick={() => add('pricing_zones', { name: 'New zone', min_fee_kobo: 0, sort_order: (zones.data?.length ?? 0) + 1 }, zones.reload)}><IonIcon slot="start" icon={addOutline} />Add zone</IonButton></div>

      <h2 className="section-title">Waybill coordination fees</h2>
      {wb.loading ? <Loading /> : wb.data?.map((t) => <WaybillRow key={t.id} t={t} reload={wb.reload} />)}
      <div className="ion-padding-horizontal"><IonButton fill="outline" onClick={() => add('waybill_fee_tiers', { label: 'New tier', min_kg: 0, min_fee_kobo: 0, max_fee_kobo: 0 }, wb.reload)}><IonIcon slot="start" icon={addOutline} />Add tier</IonButton></div>

      <h2 className="section-title">Temu sourcing fees</h2>
      {temu.loading ? <Loading /> : temu.data?.map((t) => <TemuRow key={t.id} t={t} reload={temu.reload} />)}
      <div className="ion-padding-horizontal"><IonButton fill="outline" onClick={() => add('temu_fee_tiers', { min_items: 1, fee_kobo: 0 }, temu.reload)}><IonIcon slot="start" icon={addOutline} />Add tier</IonButton></div>
    </Page>
  );
}
