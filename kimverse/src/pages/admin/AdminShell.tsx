import { IonContent, IonHeader, IonIcon, IonItem, IonLabel, IonList, IonMenu, IonMenuToggle, IonRouterOutlet, IonSplitPane, IonTitle, IonToolbar } from '@ionic/react';
import { cashOutline, shieldCheckmarkOutline, cubeOutline, documentTextOutline, exitOutline, gridOutline, listOutline, peopleOutline, pricetagsOutline, storefrontOutline, walletOutline } from 'ionicons/icons';
import { Redirect, Route, useHistory, useLocation } from 'react-router-dom';
import { Loading } from '../../components/States';
import { useAuth } from '../../context/AuthContext';
import AdminAdmins from './AdminAdmins';
import AdminAudit from './AdminAudit';
import AdminBank from './AdminBank';
import AdminCustomers from './AdminCustomers';
import AdminDashboard from './AdminDashboard';
import AdminOrderDetail from './AdminOrderDetail';
import AdminOrders from './AdminOrders';
import AdminPayments from './AdminPayments';
import AdminPricing from './AdminPricing';
import AdminProducts from './AdminProducts';

const NAV = [
  { href: '/admin/dashboard', label: 'Dashboard', icon: gridOutline },
  { href: '/admin/payments', label: 'Payment Verification', icon: cashOutline },
  { href: '/admin/orders', label: 'Orders & Requests', icon: listOutline },
  { href: '/admin/products', label: 'Products', icon: cubeOutline },
  { href: '/admin/customers', label: 'Customers', icon: peopleOutline },
  { href: '/admin/pricing', label: 'Pricing', icon: pricetagsOutline },
  { href: '/admin/bank', label: 'Bank Account', icon: walletOutline },
  { href: '/admin/audit', label: 'Audit Log', icon: documentTextOutline },
];
const SUPER_NAV = { href: '/admin/admins', label: 'Administrators', icon: shieldCheckmarkOutline };

/** Admin portal. The UI guard is a convenience only: every admin action is enforced by RLS and RPC checks in the database. */
export default function AdminShell() {
  const { isAdmin, isSuperAdmin, session, loading, signOut } = useAuth();
  const { pathname } = useLocation();
  const history = useHistory();

  if (loading) return <Loading />;
  if (!session) return <Redirect to={{ pathname: '/login', state: { from: '/admin/dashboard' } }} />;
  if (!isAdmin) return <Redirect to="/home" />;

  return (
    <IonSplitPane contentId="admin-main">
      <IonMenu contentId="admin-main">
        <IonHeader><IonToolbar><IonTitle>KIMVERSE Admin</IonTitle></IonToolbar></IonHeader>
        <IonContent>
          <IonList>
            {(isSuperAdmin ? [...NAV, SUPER_NAV] : NAV).map((n) => (
              <IonMenuToggle key={n.href} autoHide={false}>
                <IonItem routerLink={n.href} routerDirection="root" lines="none" className={pathname.startsWith(n.href) ? 'active' : ''}>
                  <IonIcon slot="start" icon={n.icon} /><IonLabel>{n.label}</IonLabel>
                </IonItem>
              </IonMenuToggle>
            ))}
            <IonMenuToggle autoHide={false}>
              <IonItem routerLink="/home" routerDirection="root" lines="none"><IonIcon slot="start" icon={storefrontOutline} /><IonLabel>View storefront</IonLabel></IonItem>
            </IonMenuToggle>
            <IonItem button lines="none" onClick={async () => { await signOut(); history.replace('/login'); }}><IonIcon slot="start" icon={exitOutline} /><IonLabel>Sign out</IonLabel></IonItem>
          </IonList>
        </IonContent>
      </IonMenu>
      <IonRouterOutlet id="admin-main">
        <Route exact path="/admin/dashboard" component={AdminDashboard} />
        <Route exact path="/admin/payments" component={AdminPayments} />
        <Route exact path="/admin/orders" component={AdminOrders} />
        <Route exact path="/admin/orders/:id" component={AdminOrderDetail} />
        <Route exact path="/admin/products" component={AdminProducts} />
        <Route exact path="/admin/customers" component={AdminCustomers} />
        <Route exact path="/admin/pricing" component={AdminPricing} />
        <Route exact path="/admin/bank" component={AdminBank} />
        <Route exact path="/admin/audit" component={AdminAudit} />
        <Route exact path="/admin/admins" component={AdminAdmins} />
        <Route exact path="/admin"><Redirect to="/admin/dashboard" /></Route>
      </IonRouterOutlet>
    </IonSplitPane>
  );
}
