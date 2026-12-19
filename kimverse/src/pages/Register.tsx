import { useState, type FormEvent } from 'react';
import { IonButton, IonContent, IonInput, IonPage } from '@ionic/react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { errMsg } from '../lib/format';

export default function Register() {
  const { signUp } = useAuth();
  const [f, setF] = useState({ fullName: '', phone: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const set = (k: keyof typeof f) => (e: CustomEvent) => setF((s) => ({ ...s, [k]: String(e.detail.value ?? '') }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (f.password.length < 8) { setError('Password must be at least 8 characters.'); return; }
    setBusy(true); setError(null);
    try { const r = await signUp({ ...f, email: f.email.trim() }); setConfirm(r.needsConfirmation); } catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  }

  return (
    <IonPage>
      <IonContent>
        <div className="hero"><img src="/assets/logo.jpg" alt="KIMVERSE" /><p>Create your account</p></div>
        {confirm ? (
          <div className="panel"><h3>Check your email</h3><p>We sent a confirmation link to <strong>{f.email}</strong>. Confirm it, then <Link to="/login">sign in</Link>.</p></div>
        ) : (
          <form onSubmit={submit} className="panel">
            <IonInput label="Full name" labelPlacement="stacked" fill="outline" value={f.fullName} onIonInput={set('fullName')} required />
            <IonInput className="ion-margin-top" label="Phone (WhatsApp)" labelPlacement="stacked" fill="outline" type="tel" value={f.phone} onIonInput={set('phone')} required />
            <IonInput className="ion-margin-top" label="Email" labelPlacement="stacked" fill="outline" type="email" value={f.email} onIonInput={set('email')} required />
            <IonInput className="ion-margin-top" label="Password (min 8 characters)" labelPlacement="stacked" fill="outline" type="password" value={f.password} onIonInput={set('password')} required />
            {error && <p className="error">{error}</p>}
            <IonButton expand="block" type="submit" className="ion-margin-top" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</IonButton>
            <p className="muted" style={{ textAlign: 'center' }}>Already registered? <Link to="/login">Sign in</Link></p>
          </form>
        )}
      </IonContent>
    </IonPage>
  );
}
