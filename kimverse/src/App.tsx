import { IonApp, IonBadge, IonIcon, IonLabel, IonRouterOutlet, IonTabBar, IonTabButton, IonTabs } from '@ionic/react';
import { IonReactRouter } from '@ionic/react-router';
import { bagHandleOutline, cartOutline, homeOutline, personOutline, sparklesOutline } from 'ionicons/icons';
import { Redirect, Route } from 'react-router-dom';
import { PrivateRoute } from './components/Guards';
import { AuthProvider } from './context/AuthContext';
import { CartProvider, useCart } from './context/CartContext';
import { NotificationsProvider } from './context/NotificationsContext';
import Account from './pages/Account';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';
import Contact from './pages/Contact';
import Delivery from './pages/Delivery';
import Home from './pages/Home';
import Login from './pages/Login';
import Notifications from './pages/Notifications';
import OrderDetail from './pages/OrderDetail';
import Orders from './pages/Orders';
import ProductDetail from './pages/ProductDetail';
import Register from './pages/Register';
import Services from './pages/Services';
import Shop from './pages/Shop';
import Temu from './pages/Temu';
import Waybill from './pages/Waybill';
import AdminShell from './pages/admin/AdminShell';

const CUSTOMER_PATHS = 'home|shop|product|services|contact|cart|checkout|orders|delivery|waybill|temu|account|notifications';

function CustomerTabs() {
  const { count } = useCart();
  return (
    <IonTabs>
      <IonRouterOutlet>
        <Route exact path="/home" component={Home} />
        <Route exact path="/shop" component={Shop} />
        <Route exact path="/product/:id" component={ProductDetail} />
        <Route exact path="/services" component={Services} />
        <Route exact path="/contact" component={Contact} />
        <PrivateRoute exact path="/cart" component={Cart} />
        <PrivateRoute exact path="/checkout" component={Checkout} />
        <PrivateRoute exact path="/orders" component={Orders} />
        <PrivateRoute exact path="/orders/:id" component={OrderDetail} />
        <Route exact path="/delivery" component={Delivery} />
        <Route exact path="/waybill" component={Waybill} />
        <Route exact path="/temu" component={Temu} />
        <PrivateRoute exact path="/account" component={Account} />
        <PrivateRoute exact path="/notifications" component={Notifications} />
      </IonRouterOutlet>
      <IonTabBar slot="bottom">
        <IonTabButton tab="home" href="/home"><IonIcon icon={homeOutline} /><IonLabel>Home</IonLabel></IonTabButton>
        <IonTabButton tab="shop" href="/shop"><IonIcon icon={bagHandleOutline} /><IonLabel>Shop</IonLabel></IonTabButton>
        <IonTabButton tab="services" href="/services"><IonIcon icon={sparklesOutline} /><IonLabel>Services</IonLabel></IonTabButton>
        <IonTabButton tab="cart" href="/cart"><IonIcon icon={cartOutline} />{count > 0 && <IonBadge color="danger">{count}</IonBadge>}<IonLabel>Cart</IonLabel></IonTabButton>
        <IonTabButton tab="account" href="/account"><IonIcon icon={personOutline} /><IonLabel>Account</IonLabel></IonTabButton>
      </IonTabBar>
    </IonTabs>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <NotificationsProvider>
          <IonApp>
            <IonReactRouter>
              <IonRouterOutlet>
                <Route exact path="/login" component={Login} />
                <Route exact path="/register" component={Register} />
                <Route path="/admin" component={AdminShell} />
                {/* Tabs only claim the customer paths. A bare path="/" would also match /login and /admin and paint over them. */}
                <Route path={`/:tab(${CUSTOMER_PATHS})`} component={CustomerTabs} />
                <Route exact path="/"><Redirect to="/home" /></Route>
              </IonRouterOutlet>
            </IonReactRouter>
          </IonApp>
        </NotificationsProvider>
      </CartProvider>
    </AuthProvider>
  );
}
