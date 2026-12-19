import { IonButton, IonIcon } from '@ionic/react';
import { copyOutline } from 'ionicons/icons';
import { getBankAccount } from '../services/payments';
import { useLoad } from '../lib/hooks';
import { formatKobo } from '../lib/format';
import { Loading } from './States';

export default function BankDetails({ amountKobo }: { amountKobo: number }) {
  const { data: bank, loading } = useLoad(getBankAccount, []);
  if (loading) return <Loading />;
  const ready = bank?.account_number && bank.bank_name;
  return (
    <div className="bank-box">
      <div className="muted">Transfer exactly</div>
      <div className="amount">{formatKobo(amountKobo)}</div>
      {ready ? (
        <>
          <div className="row"><span>Bank</span><strong>{bank!.bank_name}</strong></div>
          <div className="row"><span>Account name</span><strong>{bank!.account_name}</strong></div>
          <div className="row">
            <span>Account number</span>
            <strong>
              {bank!.account_number}
              <IonButton size="small" fill="clear" onClick={() => void navigator.clipboard?.writeText(bank!.account_number ?? '')}>
                <IonIcon icon={copyOutline} slot="icon-only" />
              </IonButton>
            </strong>
          </div>
        </>
      ) : (
        <p className="error">Payment details are not available yet. Please contact KIMVERSE support.</p>
      )}
    </div>
  );
}
