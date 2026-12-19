import type { ReactNode } from 'react';
import { IonBackButton, IonButtons, IonContent, IonHeader, IonMenuButton, IonPage, IonTitle, IonToolbar } from '@ionic/react';

interface Props {
  title: string;
  backHref?: string;
  menu?: boolean;
  end?: ReactNode;
  children: ReactNode;
  className?: string;
}

export default function Page({ title, backHref, menu, end, children, className }: Props) {
  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start">
            {backHref && <IonBackButton defaultHref={backHref} />}
            {menu && <IonMenuButton />}
          </IonButtons>
          <IonTitle>{title}</IonTitle>
          {end && <IonButtons slot="end">{end}</IonButtons>}
        </IonToolbar>
      </IonHeader>
      <IonContent className={className}>
        <div className="container">{children}</div>
      </IonContent>
    </IonPage>
  );
}
