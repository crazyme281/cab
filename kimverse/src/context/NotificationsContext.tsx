import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';
import { unreadCount } from '../services/notifications';

interface State { unread: number; refresh: () => Promise<void> }
const Ctx = createContext<State>({ unread: 0, refresh: async () => {} });

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const uid = session?.user.id;
  const [unread, setUnread] = useState(0);

  const refresh = useCallback(async () => {
    if (!uid) { setUnread(0); return; }
    try { setUnread(await unreadCount()); } catch { /* badge is best-effort */ }
  }, [uid]);

  useEffect(() => {
    void refresh();
    if (!uid) return;
    const channel = supabase.channel(`notifications-${uid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${uid}` }, () => { void refresh(); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [uid, refresh]);

  const value = useMemo(() => ({ unread, refresh }), [unread, refresh]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useNotifications = () => useContext(Ctx);
