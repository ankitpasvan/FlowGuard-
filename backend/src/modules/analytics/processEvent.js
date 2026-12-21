import { ProcessedEvent, TrafficAggregate } from './analytics.model.js';

/**
 * Ek traffic event ko aggregate me badlo.
 *
 * Idempotency: Kafka at-least-once delivery deta hai, matlab same event
 * do baar aa sakta hai. ProcessedEvent me eventId unique hai; duplicate
 * aaye to hum use skip kar dete hain, count double nahi hota.
 */
export async function processTrafficEvent(event) {
  if (!event || !event.eventId || !event.tenantId) {
    throw new Error('Invalid traffic event: eventId and tenantId required');
  }

  try {
    await ProcessedEvent.create({ eventId: event.eventId });
  } catch (error) {
    if (error.code === 11000) {
      return { processed: false, duplicate: true };
    }
    throw error;
  }

  const timestamp = new Date(event.timestamp || Date.now());
  const hourBucket = new Date(
    Date.UTC(
      timestamp.getUTCFullYear(),
      timestamp.getUTCMonth(),
      timestamp.getUTCDate(),
      timestamp.getUTCHours(),
    ),
  );

  const statusCode = event.statusCode || 0;
  await TrafficAggregate.updateOne(
    {
      tenant: event.tenantId,
      routeId: event.routeId || 'unknown',
      hourBucket,
    },
    {
      $setOnInsert: { routeName: event.routeName || '' },
      $inc: {
        requestCount: 1,
        errorCount: statusCode >= 500 ? 1 : 0,
        rateLimitedCount: statusCode === 429 ? 1 : 0,
        blockedCount: statusCode === 403 ? 1 : 0,
        totalLatencyMs: event.latencyMs || 0,
      },
    },
    { upsert: true },
  );

  return { processed: true, duplicate: false };
}
