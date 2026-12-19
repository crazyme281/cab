import { IonButton, IonIcon, useIonToast } from '@ionic/react';
import { addOutline, removeOutline, trashOutline } from 'ionicons/icons';
import Page from '../components/Page';
import { Empty, Loading } from '../components/States';
import { lineUnitPrice, useCart } from '../context/CartContext';
import { errMsg, formatKobo } from '../lib/format';

export default function Cart() {
  const { lines, loading, subtotal, setQty } = useCart();
  const [toast] = useIonToast();
  const change = async (id: string, q: number) => {
    try { await setQty(id, q); } catch (e) { await toast({ message: errMsg(e), duration: 2500, color: 'danger' }); }
  };

  return (
    <Page title="My Cart">
      {loading && !lines.length ? <Loading /> : !lines.length ? (
        <Empty>Your cart is empty.<br /><IonButton routerLink="/shop" fill="clear">Browse the shop</IonButton></Empty>
      ) : (
        <>
          {lines.map((l) => {
            const img = [...l.variant.product.product_images].sort((a, b) => a.sort_order - b.sort_order)[0]?.url;
            const max = l.variant.product.is_preorder ? 20 : l.variant.stock;
            return (
              <div className="panel" key={l.id} style={{ display: 'flex', gap: 12 }}>
                {img && <img src={img} alt="" style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 12 }} />}
                <div style={{ flex: 1 }}>
                  <strong style={{ fontSize: '.9rem' }}>{l.variant.product.name}</strong>
                  <div className="muted">{l.variant.label}</div>
                  <div className="price">{formatKobo(lineUnitPrice(l))}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <IonButton size="small" fill="outline" onClick={() => change(l.id, l.quantity - 1)}><IonIcon slot="icon-only" icon={removeOutline} /></IonButton>
                    <span>{l.quantity}</span>
                    <IonButton size="small" fill="outline" disabled={l.quantity >= max} onClick={() => change(l.id, l.quantity + 1)}><IonIcon slot="icon-only" icon={addOutline} /></IonButton>
                    <IonButton size="small" fill="clear" color="danger" onClick={() => change(l.id, 0)}><IonIcon slot="icon-only" icon={trashOutline} /></IonButton>
                  </div>
                </div>
              </div>
            );
          })}
          <div className="panel">
            <div className="row total"><span>Subtotal</span><span>{formatKobo(subtotal)}</span></div>
            <p className="muted">Final total is confirmed at checkout. Delivery is booked separately.</p>
            <IonButton expand="block" routerLink="/checkout">Checkout</IonButton>
          </div>
        </>
      )}
    </Page>
  );
}
