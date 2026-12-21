import { asyncHandler } from '../../common/utils/asyncHandler.js';
import { TrafficAggregate } from './analytics.model.js';

export const summaryHandler = asyncHandler(async (req, res) => {
  const aggregates = await TrafficAggregate.find({ tenant: req.tenantId });

  const totalRequests = aggregates.reduce((sum, a) => sum + a.requestCount, 0);
  const totalErrors = aggregates.reduce((sum, a) => sum + a.errorCount, 0);
  const totalRateLimited = aggregates.reduce((sum, a) => sum + a.rateLimitedCount, 0);
  const totalBlocked = aggregates.reduce((sum, a) => sum + a.blockedCount, 0);
  const totalLatency = aggregates.reduce((sum, a) => sum + a.totalLatencyMs, 0);

  const byRouteMap = new Map();
  for (const aggregate of aggregates) {
    const current = byRouteMap.get(aggregate.routeId) || {
      routeId: aggregate.routeId,
      routeName: aggregate.routeName,
      requestCount: 0,
      errorCount: 0,
      totalLatencyMs: 0,
    };
    current.requestCount += aggregate.requestCount;
    current.errorCount += aggregate.errorCount;
    current.totalLatencyMs += aggregate.totalLatencyMs;
    byRouteMap.set(aggregate.routeId, current);
  }

  res.status(200).json({
    success: true,
    data: {
      totalRequests,
      totalErrors,
      totalRateLimited,
      totalBlocked,
      averageLatencyMs:
        totalRequests > 0 ? Math.round((totalLatency / totalRequests) * 100) / 100 : 0,
      byRoute: [...byRouteMap.values()].map((route) => ({
        routeId: route.routeId,
        routeName: route.routeName,
        requestCount: route.requestCount,
        errorCount: route.errorCount,
        averageLatencyMs:
          route.requestCount > 0
            ? Math.round((route.totalLatencyMs / route.requestCount) * 100) / 100
            : 0,
      })),
    },
  });
});

export const timeseriesHandler = asyncHandler(async (req, res) => {
  const aggregates = await TrafficAggregate.find({ tenant: req.tenantId }).sort({
    hourBucket: 1,
  });

  const byHour = new Map();
  for (const aggregate of aggregates) {
    const key = aggregate.hourBucket.toISOString();
    const current = byHour.get(key) || {
      hour: key,
      requestCount: 0,
      errorCount: 0,
      rateLimitedCount: 0,
      blockedCount: 0,
    };
    current.requestCount += aggregate.requestCount;
    current.errorCount += aggregate.errorCount;
    current.rateLimitedCount += aggregate.rateLimitedCount;
    current.blockedCount += aggregate.blockedCount;
    byHour.set(key, current);
  }

  res.status(200).json({
    success: true,
    data: { series: [...byHour.values()] },
  });
});
