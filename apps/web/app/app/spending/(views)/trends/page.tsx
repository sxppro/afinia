import { Suspense } from 'react';
import SpendingTrends, {
  SpendingTrendsSkeleton,
} from '../../_components/spending-trends';
import SpendingViewTransition from '../../_components/spending-view-transition';

const SpendingTrendsPage = ({
  searchParams,
}: {
  searchParams: Promise<{
    heatmap?: string | string[];
    heatmapView?: string | string[];
  }>;
}) => (
  <SpendingViewTransition>
    <Suspense fallback={<SpendingTrendsSkeleton />}>
      <SpendingTrends searchParams={searchParams} />
    </Suspense>
  </SpendingViewTransition>
);

export default SpendingTrendsPage;
