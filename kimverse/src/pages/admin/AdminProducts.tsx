import { useRef, useState } from 'react';
import { IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonInput, IonItem, IonLabel, IonList, IonModal, IonSelect, IonSelectOption, IonTextarea, IonTitle, IonToggle, IonToolbar, useIonToast } from '@ionic/react';
import { addOutline, trashOutline } from 'ionicons/icons';
import NairaInput, { NumField } from '../../components/NairaInput';
import Page from '../../components/Page';
import { Empty, ErrorText, Loading } from '../../components/States';
import { errMsg, formatKobo } from '../../lib/format';
import { useLoad } from '../../lib/hooks';
import type { Category, Product } from '../../lib/types';
import { deleteProductImage, listAllProducts, saveProduct, uploadProductImage, type ProductInput } from '../../services/admin';
import { listCategories } from '../../services/catalog';

type VariantDraft = ProductInput['variants'][number];

function Editor({ product, categories, onSaved, onClose }: { product: Product | null; categories: Category[]; onSaved: (id: string) => void; onClose: () => void }) {
  const [toast] = useIonToast();
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [f, setF] = useState({
    name: product?.name ?? '', description: product?.description ?? '', category_id: product?.category_id ?? null as string | null,
    price_kobo: product?.price_kobo ?? 0, promo_price_kobo: product?.promo_price_kobo ?? null as number | null,
    is_preorder: product?.is_preorder ?? false, active: product?.active ?? true,
  });
  const [variants, setVariants] = useState<VariantDraft[]>(product?.product_variants.map((v) => ({ ...v })) ?? [{ label: 'Default', price_kobo: null, stock: 0, active: true }]);
  const setV = (i: number, p: Partial<VariantDraft>) => setVariants((a) => a.map((v, j) => (j === i ? { ...v, ...p } : v)));
  const guard = async (fn: () => Promise<void>) => {
    setBusy(true);
    try { await fn(); } catch (e) { await toast({ message: errMsg(e), duration: 4000, color: 'danger' }); } finally { setBusy(false); }
  };

  const save = () => guard(async () => {
    if (!f.name.trim()) throw new Error('Product name is required.');
    if (f.price_kobo <= 0) throw new Error('Enter a price.');
    if (!variants.length || variants.some((v) => !v.label.trim())) throw new Error('Every variant needs a label.');
    const id = await saveProduct({ id: product?.id, ...f, variants });
    await toast({ message: 'Product saved', duration: 1500, color: 'success' });
    onSaved(id);
  });

  return (
    <>
      <IonHeader><IonToolbar><IonTitle>{product ? 'Edit product' : 'New product'}</IonTitle><IonButtons slot="end"><IonButton onClick={onClose}>Close</IonButton></IonButtons></IonToolbar></IonHeader>
      <IonContent className="ion-padding">
        <IonInput label="Name" labelPlacement="stacked" fill="outline" value={f.name} onIonInput={(e) => setF({ ...f, name: String(e.detail.value ?? '') })} />
        <IonTextarea className="ion-margin-top" label="Description" labelPlacement="stacked" fill="outline" value={f.description} onIonInput={(e) => setF({ ...f, description: String(e.detail.value ?? '') })} />
        <IonSelect className="ion-margin-top" label="Category" labelPlacement="stacked" fill="outline" value={f.category_id} onIonChange={(e) => setF({ ...f, category_id: e.detail.value })}>
          {categories.map((c) => <IonSelectOption key={c.id} value={c.id}>{c.name}</IonSelectOption>)}
        </IonSelect>
        <div className="inline-fields ion-margin-top">
          <NairaInput label="Price (₦)" kobo={f.price_kobo} onChange={(k) => setF({ ...f, price_kobo: k ?? 0 })} />
          <NairaInput label="Promo price (₦)" kobo={f.promo_price_kobo} onChange={(k) => setF({ ...f, promo_price_kobo: k })} />
        </div>
        <IonToggle className="ion-margin-top" checked={f.is_preorder} onIonChange={(e) => setF({ ...f, is_preorder: e.detail.checked })}>Pre-order (ignores stock)</IonToggle>
        <IonToggle checked={f.active} onIonChange={(e) => setF({ ...f, active: e.detail.checked })}>Visible in shop</IonToggle>

        <h3>Variants (models / designs)</h3>
        {variants.map((v, i) => (
          <div className="panel" key={v.id ?? `n${i}`} style={{ margin: '8px 0' }}>
            <IonInput label="Label" labelPlacement="stacked" fill="outline" value={v.label} onIonInput={(e) => setV(i, { label: String(e.detail.value ?? '') })} />
            <div className="inline-fields ion-margin-top">
              <NumField label="Stock" value={v.stock} onChange={(n) => setV(i, { stock: Math.max(0, Math.floor(n ?? 0)) })} />
              <NairaInput label="Price override (₦)" kobo={v.price_kobo} onChange={(k) => setV(i, { price_kobo: k })} />
            </div>
            <IonToggle checked={v.active} onIonChange={(e) => setV(i, { active: e.detail.checked })}>Active</IonToggle>
            {!v.id && <IonButton size="small" fill="clear" color="danger" onClick={() => setVariants((a) => a.filter((_, j) => j !== i))}><IonIcon slot="icon-only" icon={trashOutline} /></IonButton>}
          </div>
        ))}
        <IonButton fill="outline" size="small" onClick={() => setVariants((a) => [...a, { label: '', price_kobo: null, stock: 0, active: true }])}><IonIcon slot="start" icon={addOutline} />Add variant</IonButton>

        <IonButton expand="block" className="ion-margin-top" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save product'}</IonButton>

        {product && (
          <>
            <h3>Photos</h3>
            <div className="chips">
              {product.product_images.map((im) => (
                <div key={im.id} style={{ position: 'relative' }}>
                  <img src={im.url} alt="" style={{ width: 80, height: 80, objectFit: 'cover', borderRadius: 10 }} />
                  <IonButton size="small" color="danger" style={{ position: 'absolute', top: -6, right: -6 }} onClick={() => guard(async () => { await deleteProductImage(im.id, im.url); onSaved(product.id); })}><IonIcon slot="icon-only" icon={trashOutline} /></IonButton>
                </div>
              ))}
            </div>
            <input ref={fileRef} type="file" accept="image/*" multiple onChange={(e) => guard(async () => {
              const files = [...(e.target.files ?? [])];
              for (const [i, file] of files.entries()) await uploadProductImage(product.id, file, product.product_images.length + i);
              if (fileRef.current) fileRef.current.value = '';
              onSaved(product.id);
            })} />
          </>
        )}
        {!product && <p className="muted">Save the product first, then add photos.</p>}
      </IonContent>
    </>
  );
}

export default function AdminProducts() {
  const products = useLoad(listAllProducts, [], true);
  const cats = useLoad(listCategories, []);
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const product = editing && editing !== 'new' ? products.data?.find((p) => p.id === editing) ?? null : null;

  return (
    <Page title="Products" menu end={<IonButton onClick={() => setEditing('new')}><IonIcon slot="start" icon={addOutline} />New</IonButton>}>
      <ErrorText message={products.error} />
      {products.loading && !products.data ? <Loading /> : !products.data?.length ? <Empty>No products yet. Tap “New”.</Empty> : (
        <IonList inset>
          {products.data.map((p) => (
            <IonItem key={p.id} button detail onClick={() => setEditing(p.id)}>
              {p.product_images[0] && <img slot="start" src={p.product_images[0].url} alt="" style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 8 }} />}
              <IonLabel><h2>{p.name}{!p.active && ' (hidden)'}</h2><p>{formatKobo(p.price_kobo)} · {p.product_variants.reduce((n, v) => n + v.stock, 0)} in stock</p></IonLabel>
            </IonItem>
          ))}
        </IonList>
      )}
      <IonModal isOpen={editing !== null} onDidDismiss={() => setEditing(null)}>
        {editing !== null && (
          <Editor key={editing} product={product} categories={cats.data ?? []} onClose={() => setEditing(null)}
            onSaved={(id) => { setEditing(id); products.reload(); }} />
        )}
      </IonModal>
    </Page>
  );
}
