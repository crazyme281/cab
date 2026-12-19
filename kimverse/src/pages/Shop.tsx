import { useState } from 'react';
import { IonChip, IonSearchbar } from '@ionic/react';
import Page from '../components/Page';
import ProductCard from '../components/ProductCard';
import { Empty, ErrorText, Loading } from '../components/States';
import { useDebounced, useLoad } from '../lib/hooks';
import { listCategories, listProducts } from '../services/catalog';

export default function Shop() {
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('');
  const q = useDebounced(search, 300);
  const cats = useLoad(listCategories, []);
  const prods = useLoad(() => listProducts({ categoryId: cat || undefined, search: q }), [cat, q], true);

  return (
    <Page title="Shop">
      <IonSearchbar value={search} placeholder="Search cases & accessories" onIonInput={(e) => setSearch(String(e.detail.value ?? ''))} />
      <div className="chips">
        <IonChip color={cat === '' ? 'primary' : undefined} outline={cat !== ''} onClick={() => setCat('')}>All</IonChip>
        {cats.data?.map((c) => (
          <IonChip key={c.id} color={cat === c.id ? 'primary' : undefined} outline={cat !== c.id} onClick={() => setCat(c.id)}>{c.name}</IonChip>
        ))}
      </div>
      <ErrorText message={prods.error} />
      {prods.loading ? <Loading /> : prods.data?.length ? (
        <div className="grid">{prods.data.map((p) => <ProductCard key={p.id} product={p} />)}</div>
      ) : <Empty>No products found.</Empty>}
    </Page>
  );
}
