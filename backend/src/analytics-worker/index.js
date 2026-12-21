import { Kafka } from 'kafkajs';
import { connectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { logger } from '../common/logger.js';
import { processTrafficEvent } from '../modules/analytics/processEvent.js';
import { DLQ_TOPIC, TRAFFIC_TOPIC } from '../gateway/analyticsProducer.js';

const log = logger.child({ service: 'analytics-worker' });

async function start() {
  await connectDB();
  log.info('Analytics worker connected to MongoDB');

  const kafka = new Kafka({
    clientId: 'flowguard-analytics-worker',
    brokers: env.KAFKA_BROKERS.split(','),
  });

  const admin = kafka.admin();
  await admin.connect();
  await admin.createTopics({
    topics: [
      { topic: TRAFFIC_TOPIC, numPartitions: 3, replicationFactor: 1 },
      { topic: DLQ_TOPIC, numPartitions: 1, replicationFactor: 1 },
    ],
  });
  await admin.disconnect();
  log.info('Kafka topics ready');

  const producer = kafka.producer();
  await producer.connect();

  const consumer = kafka.consumer({ groupId: 'flowguard-analytics' });
  await consumer.connect();
  await consumer.subscribe({ topic: TRAFFIC_TOPIC, fromBeginning: false });
  log.info('Analytics worker consuming traffic events');

  await consumer.run({
    eachMessage: async ({ message }) => {
      const raw = message.value?.toString();
      try {
        const event = JSON.parse(raw);
        const result = await processTrafficEvent(event);
        log.info(
          { eventId: event.eventId, duplicate: result.duplicate },
          'Traffic event processed',
        );
      } catch (error) {
        // Kharab event poori pipeline nahi rokega: DLQ me bhej do,
        // baad me inspect karke fix kar sakte hain.
        log.error({ err: error }, 'Traffic event failed, sending to DLQ');
        await producer.send({
          topic: DLQ_TOPIC,
          messages: [
            {
              value: JSON.stringify({
                raw,
                error: error.message,
                failedAt: new Date().toISOString(),
              }),
            },
          ],
        });
      }
    },
  });
}

start().catch((error) => {
  log.error({ err: error }, 'Analytics worker failed to start');
  process.exit(1);
});
