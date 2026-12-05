import CategoryIcon from '@/components/icons/category-icon';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { SparkBarChart } from '@/components/ui/spark-chart';
import CurrencyFlow from '@/components/vis/currency-flow';
import { getStartOfDay } from '@/lib/dateTime';
import { getParentCategories } from '@/lib/db/category';
import { getSpendingByCategoryAndMonth } from '@/lib/db/spending';
import { siteConfig } from '@/lib/siteConfig';
import { cn, colours } from '@/lib/ui';
import {
  eachMonthOfInterval,
  endOfMonth,
  format,
  startOfMonth,
  subMonths,
} from 'date-fns';
import Link from 'next/link';
import { connection } from 'next/server';

type MonthlySpending = { label: string; value: number };

const MONTHS_OF_HISTORY = 6;

/**
 * Retrieves spending history for specified categories
 */
const getSpendingHistory = async (
  categoryIds: string[]
): Promise<Map<string, MonthlySpending[]>> => {
  await connection();
  const today = getStartOfDay();
  const range = {
    start: startOfMonth(subMonths(today, MONTHS_OF_HISTORY - 1)),
    end: endOfMonth(today),
  };
  const rows = await getSpendingByCategoryAndMonth(range);
  const spending = new Map(
    rows.map(({ categoryId, month, value }) => [
      `${categoryId}:${month}`,
      value,
    ])
  );
  const months = eachMonthOfInterval(range);

  // 6 months' spending history for each category
  return new Map(
    categoryIds.map((id) => [
      id,
      months.map((date) => ({
        label: format(date, 'MMM'),
        value: spending.get(`${id}:${format(date, 'yyyy-MM')}`) ?? 0,
      })),
    ])
  );
};

export const QuickActionsLoading = () => {
  return (
    <div className="flex flex-col gap-2">
      {[...Array(4)].map((_, i) => (
        <Card className="rounded-3xl bg-transparent p-4" key={i}>
          <CardContent className="flex items-center justify-between gap-4 p-0">
            <div className="flex items-center gap-3">
              <Skeleton className="size-10 shrink-0 rounded-lg" />
              <div className="flex flex-col gap-1">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-6 w-16" />
              </div>
            </div>
            <Skeleton className="h-12 w-28" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
};

/**
 * Quick action tile: this month's amount and 6 month spending history
 */
const QuickAction = ({
  id,
  name,
  history,
}: {
  id: string;
  name: string;
  history: MonthlySpending[];
}) => {
  return (
    <Link href={`${siteConfig.baseLinks.spending}/${id}`} key={id}>
      <Card
        className={cn(
          'rounded-3xl p-4',
          colours[id]?.backgroundMuted,
          colours[id]?.borderMuted
        )}
      >
        <CardContent className="flex items-center justify-between gap-4 p-0 font-medium">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className={cn(
                'shrink-0 rounded-lg p-2 text-white',
                colours[id]?.background
              )}
            >
              <CategoryIcon category={id} />
            </div>
            <div className="flex min-w-0 flex-col">
              <p className="truncate leading-none">{name}</p>
              <CurrencyFlow
                className="text-xl font-bold"
                value={history.at(-1)?.value ?? 0}
                options={{ signDisplay: 'never' }}
              />
            </div>
          </div>
          <SparkBarChart
            role="img"
            aria-label={`${name} spending, last ${MONTHS_OF_HISTORY} months`}
            data={history}
            index="label"
            categories={['value']}
            colors={[colours[id]?.fill ?? 'fill-up-uncategorised']}
            barCategoryGap="8%"
            className="h-12 w-28 shrink-0"
          />
        </CardContent>
      </Card>
    </Link>
  );
};

/**
 * Tiles sorted by spending highest first
 */
const QuickActions = async () => {
  const categories = await getParentCategories();
  const history = await getSpendingHistory(
    categories.map(({ category_id }) => category_id)
  );
  const quickActions = categories
    .map((category) => ({
      id: category.category_id,
      name: category.category_name,
      history: history.get(category.category_id) ?? [],
    }))
    .sort(
      (a, b) => (b.history.at(-1)?.value ?? 0) - (a.history.at(-1)?.value ?? 0)
    );

  return (
    <div className="flex flex-col gap-2">
      {quickActions.map((category) => (
        <QuickAction key={category.id} {...category} />
      ))}
    </div>
  );
};

export default QuickActions;
