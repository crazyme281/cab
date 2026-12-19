import { useState, type FormEvent } from 'react';
import { IonBadge, IonButton, IonInput, IonItem, IonLabel, IonList, useIonAlert, useIonToast } from '@ionic/react';
import { Redirect } from 'react-router-dom';
import Page from '../../components/Page';
import { ErrorText, Loading } from '../../components/States';
import { useAuth } from '../../context/AuthContext';
import { errMsg, formatDate } from '../../lib/format';
import { useLoad } from '../../lib/hooks';
import { createAdminAccount, findProfileByEmail, listStaff, setUserRole } from '../../services/admin';

/** Super admin only. The same rule is enforced server-side by the set_user_role RPC and the create-admin Edge Function. */
export default function AdminAdmins() {
  const { isSuperAdmin, loading: authLoading, session } = useAuth();
  const staff = useLoad(listStaff, [], true);
  const [alert] = useIonAlert();
  const [toast] = useIonToast();
  const [f, setF] = useState({ fullName: '', email: '', phone: '', password: '' });
  const [promoteEmail, setPromoteEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: CustomEvent) => setF((s) => ({ ...s, [k]: String(e.detail.value ?? '') }));

  if (authLoading) return <Page title="Administrators" menu><Loading /></Page>;
  if (!isSuperAdmin) return <Redirect to="/admin/dashboard" />;

  const guard = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true);
    try { await fn(); await toast({ message: ok, duration: 2500, color: 'success' }); staff.reload(); }
    catch (e) { await toast({ message: errMsg(e), duration: 4500, color: 'danger' }); }
    finally { setBusy(false); }
  };

  const create = (e: FormEvent) => {
    e.preventDefault();
    void guard(async () => {
      if (f.password.length < 8) throw new Error('Password must be at least 8 characters.');
      await createAdminAccount(f);
      setF({ fullName: '', email: '', phone: '', password: '' });
    }, 'Administrator created');
  };

  const promote = () => guard(async () => {
    const p = await findProfileByEmail(promoteEmail);
    if (!p) throw new Error('No registered user with that email.');
    await setUserRole(p.id, 'admin');
    setPromoteEmail('');
  }, 'User is now an administrator');

  const revoke = (id: string, name: string) => alert({
    header: 'Remove administrator access?',
    message: `${name} will become a normal customer and lose access to the admin portal.`,
    buttons: [{ text: 'Cancel', role: 'cancel' }, { text: 'Remove access', role: 'destructive', handler: () => { void guard(() => setUserRole(id, 'customer'), 'Access removed'); } }],
  });

  return (
    <Page title="Administrators" menu>
      <form className="panel" onSubmit={create}>
        <h3>Create an administrator</h3>
        <p className="muted">Creates a confirmed account with admin access. Share the temporary password privately and ask them to change it.</p>
        <IonInput label="Full name" labelPlacement="stacked" fill="outline" value={f.fullName} onIonInput={set('fullName')} required />
        <IonInput className="ion-margin-top" label="Email" labelPlacement="stacked" fill="outline" type="email" value={f.email} onIonInput={set('email')} required />
        <IonInput className="ion-margin-top" label="Phone (optional)" labelPlacement="stacked" fill="outline" type="tel" value={f.phone} onIonInput={set('phone')} />
        <IonInput className="ion-margin-top" label="Temporary password (min 8 characters)" labelPlacement="stacked" fill="outline" type="password" value={f.password} onIonInput={set('password')} required />
        <IonButton expand="block" type="submit" className="ion-margin-top" disabled={busy}>Create administrator</IonButton>
      </form>

      <div className="panel">
        <h3>Promote an existing customer</h3>
        <IonInput label="Customer's registered email" labelPlacement="stacked" fill="outline" type="email" value={promoteEmail} onIonInput={(e) => setPromoteEmail(String(e.detail.value ?? ''))} />
        <IonButton expand="block" fill="outline" className="ion-margin-top" disabled={busy || !promoteEmail.trim()} onClick={promote}>Make administrator</IonButton>
      </div>

      <h2 className="section-title">Current administrators</h2>
      <ErrorText message={staff.error} />
      {staff.loading && !staff.data ? <Loading /> : (
        <IonList inset>
          {staff.data?.map((s) => (
            <IonItem key={s.id}>
              <IonLabel>
                <h2>{s.full_name || 'Unnamed'} {s.role === 'super_admin' && <IonBadge color="primary">Super admin</IonBadge>}</h2>
                <p>{s.email} · Added {formatDate(s.created_at)}</p>
              </IonLabel>
              {s.role === 'admin' && s.id !== session?.user.id && (
                <IonButton slot="end" size="small" fill="outline" color="danger" disabled={busy} onClick={() => revoke(s.id, s.full_name || s.email || 'This user')}>Remove</IonButton>
              )}
            </IonItem>
          ))}
        </IonList>
      )}
    </Page>
  );
}
