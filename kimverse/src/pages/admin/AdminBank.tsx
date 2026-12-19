import { useEffect, useState } from 'react';
import { IonButton, IonInput, useIonToast } from '@ionic/react';
import Page from '../../components/Page';
import { Loading } from '../../components/States';
import { errMsg } from '../../lib/format';
import { useLoad } from '../../lib/hooks';
import { supabase } from '../../lib/supabase';
import { getBankAccount } from '../../services/payments';

export default function AdminBank() {
  const { data, loading } = useLoad(getBankAccount, [], true);
  const [f, setF] = useState({ bank_name: '', account_name: '', account_number: '' });
  const [busy, setBusy] = useState(false);
  const [toast] = useIonToast();

  useEffect(() => {
    if (data) setF({ bank_name: data.bank_name ?? '', account_name: data.account_name ?? '', account_number: data.account_number ?? '' });
  }, [data]);

  async function save() {
    setBusy(true);
    try {
      if (!/^\d{10}$/.test(f.account_number.trim())) throw new Error('Nigerian account numbers have 10 digits.');
      const { error } = await supabase.from('bank_account').update({ ...f, updated_at: new Date().toISOString() }).eq('id', true);
      if (error) throw error;
      await toast({ message: 'Bank details saved', duration: 2000, color: 'success' });
    } catch (e) { await toast({ message: errMsg(e), duration: 4000, color: 'danger' }); } finally { setBusy(false); }
  }

  const set = (k: keyof typeof f) => (e: CustomEvent) => setF((s) => ({ ...s, [k]: String(e.detail.value ?? '') }));
  return (
    <Page title="Bank Account" menu>
      {loading ? <Loading /> : (
        <div className="panel">
          <p className="muted">This single official account is shown to every customer at payment time.</p>
          <IonInput label="Bank name" labelPlacement="stacked" fill="outline" value={f.bank_name} onIonInput={set('bank_name')} />
          <IonInput className="ion-margin-top" label="Account name" labelPlacement="stacked" fill="outline" value={f.account_name} onIonInput={set('account_name')} />
          <IonInput className="ion-margin-top" label="Account number" labelPlacement="stacked" fill="outline" inputMode="numeric" maxlength={10} value={f.account_number} onIonInput={set('account_number')} />
          <IonButton expand="block" className="ion-margin-top" disabled={busy} onClick={save}>Save</IonButton>
        </div>
      )}
    </Page>
  );
}
