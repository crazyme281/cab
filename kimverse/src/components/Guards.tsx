import { Redirect, Route, type RouteComponentProps } from 'react-router-dom';
import type { ComponentType } from 'react';
import { Loading } from './States';
import { useAuth } from '../context/AuthContext';

interface Props { path: string; exact?: boolean; component: ComponentType<RouteComponentProps<any>> }

/** Requires a signed-in user; sends guests to /login and back afterwards. */
export function PrivateRoute({ component: C, ...rest }: Props) {
  const { session, loading } = useAuth();
  return (
    <Route {...rest} render={(p) =>
      loading ? <Loading /> : session ? <C {...p} /> : <Redirect to={{ pathname: '/login', state: { from: p.location.pathname } }} />
    } />
  );
}
