import mongoose from 'mongoose';

const trafficAggregateSchema = new mongoose.Schema(
  {
    tenant: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    routeId: { type: String, required: true, index: true },
    routeName: { type: String, default: '' },
    hourBucket: { type: Date, required: true, index: true },
    requestCount: { type: Number, default: 0 },
    errorCount: { type: Number, default: 0 },
    rateLimitedCount: { type: Number, default: 0 },
    blockedCount: { type: Number, default: 0 },
    totalLatencyMs: { type: Number, default: 0 },
  },
  { timestamps: true },
);

trafficAggregateSchema.index(
  { tenant: 1, routeId: 1, hourBucket: 1 },
  { unique: true },
);

export const TrafficAggregate = mongoose.model(
  'TrafficAggregate',
  trafficAggregateSchema,
);

const processedEventSchema = new mongoose.Schema(
  {
    eventId: { type: String, required: true, unique: true, index: true },
    processedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

export const ProcessedEvent = mongoose.model('ProcessedEvent', processedEventSchema);
