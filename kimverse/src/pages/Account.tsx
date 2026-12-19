import { useEffect, useState } from 'react';
import { IonButton, IonIcon, IonInput, IonItem, IonLabel, IonList, useIonToast } from '@ionic/react';
import { callOutline, listOutline, lockClosedOutline, notificationsOutline } from 'ionicons/icons';
import { useHistory } from 'react-router-dom';
import Page from '../components/Page';
import { useAuth } from '../context/AuthContext';
import { errMsg } from '../lib/format';
import { supabase } from '../lib/supabase';

export default function Account() {
  const { profile, session, isAdmin, signOut, refreshProfile } = useAuth();
  const history = useHistory();
  const [toast] = useIonToast();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { setName(profile?.full_name ?? ''); setPhone(profile?.phone ?? ''); }, [profile]);

  async function save() {
    if (!session) return;
    setBusy(true);
    try {
      const { error } = await supabase.from('profiles').update({ full_name: name.trim(), phone: phone.trim() }).eq('id', session.user.id);
      if (error) throw error;
      await refreshProfile();
      await toast({ message: 'Profile saved', duration: 1500, color: 'success' });
    } catch (e) { await toast({ message: errMsg(e), duration: 3000, color: 'danger' }); } finally { setBusy(false); }
  }

  return (
    <Page title="My Account">
      <div className="panel">
        <p className="muted">{session?.user.email}</p>
        <IonInput label="Full name" labelPlacement="stacked" fill="outline" value={name} onIonInput={(e) => setName(String(e.detail.value ?? ''))} />
        <IonInput className="ion-margin-top" label="Phone" labelPlacement="stacked" fill="outline" type="tel" value={phone} onIonInput={(e) => setPhone(String(e.detail.value ?? ''))} />
        <IonButton expand="block" className="ion-margin-top" disabled={busy} onClick={save}>Save profile</IonButton>
      </div>
      <IonList inset>
        <IonItem routerLink="/orders" detail><IonIcon slot="start" icon={listOutline} /><IonLabel>My orders & tracking</IonLabel></IonItem>
        <IonItem routerLink="/notifications" detail><IonIcon slot="start" icon={notificationsOutline} /><IonLabel>Notifications</IonLabel></IonItem>
        <IonItem routerLink="/contact" detail><IonIcon slot="start" icon={callOutline} /><IonLabel>Contact support</IonLabel></IonItem>
        {isAdmin && <IonItem routerLink="/admin/dashboard" detail><IonIcon slot="start" icon={lockClosedOutline} /><IonLabel>Admin dashboard</IonLabel></IonItem>}
      </IonList>
      <div className="ion-padding"><IonButton expand="block" fill="outline" color="medium" onClick={async () => { await signOut(); history.replace('/home'); }}>Sign out</IonButton></div>
    </Page>
  );
}
