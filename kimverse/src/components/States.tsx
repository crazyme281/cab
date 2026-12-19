import { IonSpinner } from '@ionic/react';

export const Loading = () => (
  <div style={{ display: 'flex', justifyContent: 'center', padding: 32 }}><IonSpinner color="primary" /></div>
);
export const ErrorText = ({ message }: { message: string | null }) => (message ? <p className="error ion-padding-horizontal">{message}</p> : null);
export const Empty = ({ children }: { children: React.ReactNode }) => (
  <p className="muted" style={{ textAlign: 'center', padding: 32 }}>{children}</p>
);
