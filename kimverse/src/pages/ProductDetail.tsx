import { useEffect, useState } from 'react';
import { IonBadge, IonButton, IonIcon, IonSelect, IonSelectOption, useIonToast } from '@ionic/react';
import { addOutline, removeOutline } from 'ionicons/icons';
import { useHistory, type RouteComponentProps } from 'react-router-dom';
import Page from '../components/Page';
import { ErrorText, Loading } from '../components/States';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { errMsg, formatKobo, unitPrice } from '../lib/format';
import { useLoad } from '../lib/hooks';
import { getProduct } from '../services/catalog';

export default function ProductDetail({ match }: RouteComponentProps<{ id: string }>) {
  const { id } = match.params;
  const { data: p, loading, error } = useLoad(() => getProduct(id), [id]);
  const { session } = useAuth();
  const cart = useCart();
  const history = useHistory();
  const [toast] = useIonToast();
  const [variantId, setVariantId] = useState('');
  const [qty, setQty] = useState(1);
  const [img, setImg] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (p && !variantId) setVariantId((p.product_variants.find((v) => v.stock > 0 || p.is_preorder) ?? p.product_variants[0])?.id ?? '');
  }, [p, variantId]);

  if (loading) return <Page title="Product" backHref="/shop"><Loading /></Page>;
  if (!p) return <Page title="Product" backHref="/shop"><ErrorText message={error ?? 'Product not found.'} /></Page>;

  const v = p.product_variants.find((x) => x.id === variantId);
  const price = unitPrice(p, v);
  const available = !!v && (p.is_preorder || v.stock > 0);
  const maxQty = p.is_preorder ? 20 : v?.stock ?? 1;

  async function add() {
    if (!session) { history.push('/login', { from: `/product/${id}` }); return; }
    if (!v) return;
    setBusy(true);
    try {
      await cart.add(v.id, qty);
      await toast({ message: 'Added to cart', duration: 1500, color: 'success' });
    } catch (e) {
      await toast({ message: errMsg(e), duration: 3000, color: 'danger' });
    } finally { setBusy(false); }
  }

  return (
    <Page title={p.name} backHref="/shop">
      {p.product_images.length > 0 && (
        <>
          <img src={p.product_images[img]?.url} alt={p.name} style={{ width: '100%', maxHeight: 420, objectFit: 'cover' }} />
          {p.product_images.length > 1 && (
            <div className="chips">
              {p.product_images.map((im, i) => (
                <img key={im.id} src={im.url} alt="" onClick={() => setImg(i)} style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 8, border: i === img ? '2px solid #8a0b3c' : '2px solid transparent' }} />
              ))}
            </div>
          )}
        </>
      )}
      <div className="panel">
        <h2 style={{ margin: 0 }}>{p.name}</h2>
        <p style={{ margin: '6px 0' }}>
          <span className="price" style={{ fontSize: '1.4rem' }}>{formatKobo(price)}</span>
          {!v?.price_kobo && p.promo_price_kobo != null && p.promo_price_kobo < p.price_kobo && <span className="old-price">{formatKobo(p.price_kobo)}</span>}
          {p.is_preorder && <IonBadge color="secondary" style={{ marginLeft: 8 }}>Pre-order</IonBadge>}
        </p>
        {p.description && <p className="muted">{p.description}</p>}

        {p.product_variants.length > 0 && (
          <IonSelect label="Model / design" labelPlacement="stacked" fill="outline" value={variantId} onIonChange={(e) => { setVariantId(e.detail.value); setQty(1); }}>
            {p.product_variants.map((x) => (
              <IonSelectOption key={x.id} value={x.id} disabled={!p.is_preorder && x.stock <= 0}>{x.label}{!p.is_preorder && x.stock <= 0 ? ' (sold out)' : ''}</IonSelectOption>
            ))}
          </IonSelect>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '14px 0' }}>
          <IonButton fill="outline" size="small" disabled={qty <= 1} onClick={() => setQty(qty - 1)}><IonIcon icon={removeOutline} slot="icon-only" /></IonButton>
          <strong>{qty}</strong>
          <IonButton fill="outline" size="small" disabled={qty >= maxQty} onClick={() => setQty(qty + 1)}><IonIcon icon={addOutline} slot="icon-only" /></IonButton>
        </div>
        <IonButton expand="block" disabled={!available || busy} onClick={add}>{available ? 'Add to cart' : 'Sold out'}</IonButton>
      </div>
    </Page>
  );
}
