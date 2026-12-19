import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { addToCart, fetchCart, setCartQuantity, type CartLine } from '../services/cart';
import { unitPrice } from '../lib/format';

interface CartState {
  lines: CartLine[];
  count: number;
  subtotal: number;
  loading: boolean;
  refresh: () => Promise<void>;
  add: (variantId: string, qty: number) => Promise<void>;
  setQty: (lineId: string, qty: number) => Promise<void>;
}
const Ctx = createContext<CartState | null>(null);

export const lineUnitPrice = (l: CartLine) => unitPrice(l.variant.product, l.variant);

export function CartProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const uid = session?.user.id;
  const [lines, setLines] = useState<CartLine[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!uid) { setLines([]); return; }
    setLoading(true);
    try { setLines(await fetchCart()); } finally { setLoading(false); }
  }, [uid]);

  useEffect(() => { void refresh(); }, [refresh]);

  const value = useMemo<CartState>(() => ({
    lines, loading, refresh,
    count: lines.reduce((n, l) => n + l.quantity, 0),
    subtotal: lines.reduce((s, l) => s + lineUnitPrice(l) * l.quantity, 0),
    add: async (variantId, qty) => { if (!uid) throw new Error('Please sign in to add items to your cart.'); await addToCart(uid, variantId, qty); await refresh(); },
    setQty: async (id, qty) => { await setCartQuantity(id, qty); await refresh(); },
  }), [lines, loading, refresh, uid]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart(): CartState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useCart must be used inside <CartProvider>');
  return v;
}
