import { useEffect, useState, type FormEvent } from 'react';
import { IonButton, IonContent, IonInput, IonInputPasswordToggle, IonPage } from '@ionic/react';
import { Link, useHistory, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { errMsg } from '../lib/format';

export default function Login() {
  const { signIn, signOut, session, profile, isAdmin, loading, profileError } = useAuth();
  const history = useHistory();
  const loc = useLocation<{ from?: string } | undefined>();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (session && profile) history.replace(loc.state?.from ?? (isAdmin ? '/admin/dashboard' : '/home'));
  }, [session, profile, isAdmin, history, loc.state]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try { await signIn(email.trim(), password); } catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  }

  return (
    <IonPage>
      <IonContent>
        <div className="hero"><img src="/assets/logo.jpg" alt="KIMVERSE" /><p>Welcome back</p></div>
        <form onSubmit={submit} className="panel">
          <IonInput label="Email" labelPlacement="stacked" fill="outline" type="email" autocomplete="email" value={email} onIonInput={(e) => setEmail(String(e.detail.value ?? ''))} required />
          <IonInput className="ion-margin-top" label="Password" labelPlacement="stacked" fill="outline" type="password" autocomplete="current-password" value={password} onIonInput={(e) => setPassword(String(e.detail.value ?? ''))} required><IonInputPasswordToggle slot="end" /></IonInput>
          {error && <p className="error">{error}</p>}
          {session && !loading && !profile && profileError && (
            <p className="error">{profileError} <a href="#" onClick={(e) => { e.preventDefault(); void signOut(); }}>Sign out</a></p>
          )}
          <IonButton expand="block" type="submit" className="ion-margin-top" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</IonButton>
          <p className="muted" style={{ textAlign: 'center' }}>New to KIMVERSE? <Link to="/register">Create an account</Link></p>
          <p className="muted" style={{ textAlign: 'center' }}><Link to="/home">Continue browsing</Link></p>
        </form>
      </IonContent>
    </IonPage>
  );
}
