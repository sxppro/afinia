import DateRangePicker, {
  DateRangePickerLoading,
} from '@/components/misc/date-range-picker';
import { Skeleton } from '@/components/ui/skeleton';
import AccountBalanceByDay from '@/components/vis/account/account-balance-by-day';
import AccountBalanceTrend from '@/components/vis/account/account-balance-trend';
import { getDateRange } from '@/lib/dateTime';
import {
  getAccountBalanceByDay,
  getEarliestAccountCreatedAt,
} from '@/lib/db/account';
import { formatDistanceStrict } from 'date-fns';
import { connection } from 'next/server';
import { Suspense } from 'react';

const AccountBalanceChartsLoading = () => (
  <>
    <Skeleton className="h-6 w-full" />
    <Skeleton className="h-48 w-full" />
  </>
);

export const AccountBalanceTimelineLoading = () => (
  <div className="flex flex-col items-center gap-1">
    <AccountBalanceChartsLoading />
    <DateRangePickerLoading />
  </div>
);

const AccountBalanceCharts = async ({
  searchParams,
  lowerBound,
}: {
  searchParams: Promise<{ range?: string }>;
  lowerBound: Date;
}) => {
  await connection();
  const { range = '1m' } = await searchParams;
  const dateRange = getDateRange(range, lowerBound);
  const totalBalanceFetch = getAccountBalanceByDay({ range: dateRange });

  return (
    <div className="flex w-full flex-col gap-1">
      <Suspense fallback={<Skeleton className="h-6 w-full" />}>
        <AccountBalanceTrend
          dataFetch={totalBalanceFetch}
          label={formatDistanceStrict(dateRange.start, dateRange.end)}
        />
      </Suspense>
      <Suspense fallback={<Skeleton className="h-48 w-full" />}>
        <AccountBalanceByDay dataFetch={totalBalanceFetch} />
      </Suspense>
    </div>
  );
};

const AccountBalanceTimeline = async ({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) => {
  // Determine when account was created for lower bound
  const { date: earliestAccountCreatedAt } =
    await getEarliestAccountCreatedAt();

  if (!earliestAccountCreatedAt) {
    return (
      <div className="flex w-full flex-col gap-2">
        <p className="text-muted-foreground w-full rounded border border-dashed p-4 text-center text-sm">
          No accounts found
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-1">
      <Suspense fallback={<AccountBalanceChartsLoading />}>
        <AccountBalanceCharts
          searchParams={searchParams}
          lowerBound={earliestAccountCreatedAt}
        />
      </Suspense>
      <Suspense fallback={<DateRangePickerLoading />}>
        <DateRangePicker lowerBound={earliestAccountCreatedAt} />
      </Suspense>
    </div>
  );
};

export default AccountBalanceTimeline;
