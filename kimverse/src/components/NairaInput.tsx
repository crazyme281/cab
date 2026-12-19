import { IonInput } from '@ionic/react';

interface Props { label: string; kobo: number | null; onChange: (kobo: number | null) => void; placeholder?: string }

/** Admin types naira; value is stored and emitted as integer kobo. */
export default function NairaInput({ label, kobo, onChange, placeholder }: Props) {
  return (
    <IonInput
      label={label} labelPlacement="stacked" fill="outline" type="number" inputMode="decimal" min="0" step="0.01"
      placeholder={placeholder} value={kobo == null ? '' : kobo / 100}
      onIonInput={(e) => {
        const v = String(e.detail.value ?? '');
        onChange(v === '' ? null : Math.round(Number(v) * 100));
      }}
    />
  );
}

/** Plain nullable number field (kg, item counts, …). */
export function NumField({ label, value, onChange }: { label: string; value: number | null; onChange: (v: number | null) => void }) {
  return (
    <IonInput
      label={label} labelPlacement="stacked" fill="outline" type="number" inputMode="decimal" value={value ?? ''}
      onIonInput={(e) => { const s = String(e.detail.value ?? ''); onChange(s === '' ? null : Number(s)); }}
    />
  );
}
