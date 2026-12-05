import CurrencyFlow from '@/components/vis/currency-flow';
import { getTotalAccountBalance } from '@/lib/db/account';
import { connection } from 'next/server';

const AccountBalanceTotal = async () => {
  await connection();
  const [balance] = await getTotalAccountBalance();

  return (
    <CurrencyFlow
      className="text-4xl/tight font-semibold"
      value={balance?.value ?? 0}
      options={{ signDisplay: 'auto' }}
      hideable
    />
  );
};

export default AccountBalanceTotal;
