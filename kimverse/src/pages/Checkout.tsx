import { useEffect, useState, type FormEvent } from 'react';
import { IonButton, IonInput, IonSelect, IonSelectOption, IonTextarea } from '@ionic/react';
import { useHistory } from 'react-router-dom';
import Page from '../components/Page';
import { Empty, Loading } from '../components/States';
import { useAuth } from '../context/AuthContext';
import { lineUnitPrice, useCart } from '../context/CartContext';
import { errMsg, formatKobo } from '../lib/format';
import { useLoad } from '../lib/hooks';
import { createAddress, createShopOrder, listAddresses } from '../services/orders';

export default function Checkout() {
  const { lines, subtotal, refresh, loading } = useCart();
  const { session, profile } = useAuth();
  const history = useHistory();
  const addresses = useLoad(listAddresses, [], true);
  const [addressId, setAddressId] = useState('new');
  const [line1, setLine1] = useState('');
  const [area, setArea] = useState('');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { if (addresses.data?.length) setAddressId(addresses.data[0].id); }, [addresses.data]);
  useEffect(() => { if (profile?.phone && !phone) setPhone(profile.phone); }, [profile, phone]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!session) return;
    setBusy(true); setError(null);
    try {
      let aid = addressId;
      if (aid === 'new') {
        if (!line1.trim()) throw new Error('Please enter your delivery address.');
        aid = await createAddress(session.user.id, { line1: line1.trim(), area: area.trim(), phone: phone.trim() });
      }
      if (!phone.trim()) throw new Error('Please enter a phone number.');
      // Prices are recomputed on the server from the database; nothing from this screen is trusted.
      const orderId = await createShopOrder(aid, phone.trim(), notes.trim());
      await refresh();
      history.replace(`/orders/${orderId}`);
    } catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  }

  if (loading && !lines.length) return <Page title="Checkout" backHref="/cart"><Loading /></Page>;
  if (!lines.length) return <Page title="Checkout" backHref="/cart"><Empty>Your cart is empty.</Empty></Page>;

  return (
    <Page title="Checkout" backHref="/cart">
      <div className="panel">
        <h3>Order summary</h3>
        {lines.map((l) => (
          <div className="row" key={l.id}><span>{l.quantity} × {l.variant.product.name} <span className="muted">({l.variant.label})</span></span><span>{formatKobo(lineUnitPrice(l) * l.quantity)}</span></div>
        ))}
        <div className="row total"><span>Total</span><span>{formatKobo(subtotal)}</span></div>
      </div>

      <form className="panel" onSubmit={submit}>
        <h3>Delivery details</h3>
        {!!addresses.data?.length && (
          <IonSelect label="Address" labelPlacement="stacked" fill="outline" value={addressId} onIonChange={(e) => setAddressId(e.detail.value)}>
            {addresses.data.map((a) => <IonSelectOption key={a.id} value={a.id}>{a.line1}{a.area ? `, ${a.area}` : ''}</IonSelectOption>)}
            <IonSelectOption value="new">+ New address</IonSelectOption>
          </IonSelect>
        )}
        {addressId === 'new' && (
          <>
            <IonInput className="ion-margin-top" label="Street / landmark" labelPlacement="stacked" fill="outline" value={line1} onIonInput={(e) => setLine1(String(e.detail.value ?? ''))} />
            <IonInput className="ion-margin-top" label="Area (e.g. Marian, Big Qua)" labelPlacement="stacked" fill="outline" value={area} onIonInput={(e) => setArea(String(e.detail.value ?? ''))} />
          </>
        )}
        <IonInput className="ion-margin-top" label="Phone number" labelPlacement="stacked" fill="outline" type="tel" value={phone} onIonInput={(e) => setPhone(String(e.detail.value ?? ''))} />
        <IonTextarea className="ion-margin-top" label="Notes (optional)" labelPlacement="stacked" fill="outline" value={notes} onIonInput={(e) => setNotes(String(e.detail.value ?? ''))} />
        {error && <p className="error">{error}</p>}
        <IonButton expand="block" type="submit" className="ion-margin-top" disabled={busy}>{busy ? 'Placing order…' : 'Place order & pay'}</IonButton>
        <p className="muted">Next you will see the KIMVERSE bank account to transfer to, then upload your receipt. Your order is confirmed only after we verify the payment.</p>
      </form>
    </Page>
  );
}
