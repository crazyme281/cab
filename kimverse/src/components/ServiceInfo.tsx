import { IonButton, IonIcon } from '@ionic/react';
import { logoWhatsapp } from 'ionicons/icons';
import type { ReactNode } from 'react';
import { BRAND } from '../lib/constants';
import type { PriceRow } from '../lib/flyer';

export function PriceTable({ title, head, rows, note }: { title: string; head: [string, string]; rows: PriceRow[]; note?: string }) {
  return (
    <div className="panel">
      <h3>{title}</h3>
      <div className="row" style={{ fontWeight: 600, borderBottom: '1px solid #e8c3d0' }}><span>{head[0]}</span><span>{head[1]}</span></div>
      {rows.map((r) => (
        <div className="row" key={r.label + (r.sub ?? '')}>
          <span>{r.label}{r.sub && <><br /><span className="muted">{r.sub}</span></>}</span>
          <strong style={{ whiteSpace: 'nowrap', color: '#8a0b3c' }}>{r.price}</strong>
        </div>
      ))}
      {note && <p className="muted" style={{ marginBottom: 0 }}>{note}</p>}
    </div>
  );
}

export function Steps({ title = 'How it works', steps }: { title?: string; steps: string[] }) {
  return (
    <div className="panel">
      <h3>{title}</h3>
      <ol style={{ margin: 0, paddingLeft: 20 }}>
        {steps.map((s) => <li key={s} style={{ fontSize: '.88rem', padding: '3px 0' }}>{s}</li>)}
      </ol>
    </div>
  );
}

export function Bullets({ title, items, children }: { title: string; items: string[]; children?: ReactNode }) {
  return (
    <div className="panel">
      <h3>{title}</h3>
      <ul style={{ margin: 0, paddingLeft: 20 }}>
        {items.map((s) => <li key={s} style={{ fontSize: '.88rem', padding: '3px 0' }}>{s}</li>)}
      </ul>
      {children}
    </div>
  );
}

export function WhatsAppHelp({ text }: { text: string }) {
  return (
    <div className="panel">
      <p className="muted" style={{ marginTop: 0 }}>Questions before you book? Message us on WhatsApp ({BRAND.whatsappDisplay}).</p>
      <IonButton expand="block" color="success" href={`https://wa.me/${BRAND.whatsappIntl}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener">
        <IonIcon slot="start" icon={logoWhatsapp} />Chat on WhatsApp
      </IonButton>
    </div>
  );
}
