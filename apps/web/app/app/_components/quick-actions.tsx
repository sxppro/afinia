import CategoryIcon from '@/components/icons/category-icon';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import CurrencyFlow from '@/components/vis/currency-flow';
import { getStartOfDay } from '@/lib/dateTime';
import { getParentCategories } from '@/lib/db/category';
import { getExternalTransactions } from '@/lib/db/transaction';
import { siteConfig } from '@/lib/siteConfig';
import { cn, colours } from '@/lib/ui';
import { transactionExternalTable } from 'afinia-common/schema';
import { endOfMonth, startOfMonth } from 'date-fns';
import { sum } from 'drizzle-orm';
import Link from 'next/link';
import { connection } from 'next/server';
import { cache, Suspense } from 'react';

/**
 * This month's spending breakdown by parent category
 */
const getMonthSpendingBreakdown = cache(async () => {
  await connection();
  const range = {
    start: startOfMonth(getStartOfDay()),
    end: endOfMonth(getStartOfDay()),
  };
  const spending = await getExternalTransactions({
    select: {
      id: transactionExternalTable.category_parent_id,
      value: sum(transactionExternalTable.value_in_base_units).mapWith(Number),
    },
    range,
  }).groupBy(transactionExternalTable.category_parent_id);

  return new Map(spending.map((item) => [item.id, item.value]));
});

const QuickActionAmount = async ({ id }: { id: string }) => {
  const spending = await getMonthSpendingBreakdown();

  return (
    <CurrencyFlow className="text-xl font-bold" value={spending.get(id) ?? 0} />
  );
};

export const QuickActionsLoading = () => {
  return (
    <div className="grid grid-cols-2 gap-2">
      {[...Array(4)].map((_, i) => (
        <Card className="rounded-3xl bg-gray-50 p-4" key={i}>
          <CardContent className="flex flex-col items-start gap-1 p-0">
            <Skeleton className="mb-4 size-10 rounded-lg" />
            <Skeleton className="h-6 w-20" />
            <Skeleton className="h-6 w-16" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
};

/**
 * Single quick action tile
 * @param param0 category id and name
 */
const QuickAction = ({ id, name }: { id: string; name: string }) => {
  return (
    <Link href={`${siteConfig.baseLinks.spending}/${id}`} key={id}>
      <Card className={cn('rounded-3xl p-4', colours[id]?.background)}>
        <CardContent className="flex flex-col items-start justify-start p-0 font-medium text-white">
          <div className="mb-4 rounded-lg bg-black/20 p-2">
            <CategoryIcon category={id} />
          </div>
          <p>{name}</p>
          <Suspense fallback={<Skeleton className="h-7 w-16 opacity-20" />}>
            <QuickActionAmount id={id} />
          </Suspense>
        </CardContent>
      </Card>
    </Link>
  );
};

const QuickActions = async () => {
  const categories = await getParentCategories();
  const quickActions = categories.map((category) => ({
    id: category.category_id,
    name: category.category_name,
  }));

  return (
    <div className="grid grid-cols-2 gap-2">
      {quickActions.map((category) => (
        <QuickAction key={category.id} id={category.id} name={category.name} />
      ))}
    </div>
  );
};

export default QuickActions;
