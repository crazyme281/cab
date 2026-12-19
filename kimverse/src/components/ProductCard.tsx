import { IonBadge, IonCard, IonIcon } from '@ionic/react';
import { phonePortraitOutline } from 'ionicons/icons';
import { formatKobo } from '../lib/format';
import type { Product } from '../lib/types';

export default function ProductCard({ product: p }: { product: Product }) {
  const img = p.product_images[0]?.url;
  const onPromo = p.promo_price_kobo != null && p.promo_price_kobo < p.price_kobo;
  return (
    <IonCard className="product-card" routerLink={`/product/${p.id}`} button>
      {img ? <img src={img} alt={p.name} loading="lazy" /> : <div className="ph"><IonIcon icon={phonePortraitOutline} /></div>}
      <div className="meta">
        <p className="name">{p.name}</p>
        <span className="price">{formatKobo(onPromo ? p.promo_price_kobo : p.price_kobo)}</span>
        {onPromo && <span className="old-price">{formatKobo(p.price_kobo)}</span>}
        {p.is_preorder && <div><IonBadge color="secondary">Pre-order</IonBadge></div>}
      </div>
    </IonCard>
  );
}
