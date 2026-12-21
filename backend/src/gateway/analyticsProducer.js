import { Kafka } from 'kafkajs';
import { env } from '../config/env.js';

export const TRAFFIC_TOPIC = 'flowguard.traffic-events';
export const DLQ_TOPIC = 'flowguard.traffic-events.dlq';

/**
 * Gateway se Kafka par traffic events bhejna.
 *
 * Golden rule: analytics kabhi request ko slow ya fail nahi karega.
 * Publish fire-and-forget hai; Kafka down ho to event drop hoga,
 * client ki request phir bhi chalegi.
 */
export class AnalyticsProducer {
  constructor({ brokers, log } = {}) {
    this.log = log;
    this.kafka = new Kafka({
      clientId: 'flowguard-gateway',
      brokers: brokers || env.KAFKA_BROKERS.split(','),
      retry: { retries: 2 },
    });
    this.producer = this.kafka.producer();
    this.connected = false;
    this.connecting = null;
  }

  async ensureConnected() {
    if (this.connected) return;
    if (!this.connecting) {
      this.connecting = this.producer
        .connect()
        .then(() => {
          this.connected = true;
        })
        .finally(() => {
          this.connecting = null;
        });
    }
    await this.connecting;
  }

  publish(event) {
    this.ensureConnected()
      .then(() =>
        this.producer.send({
          topic: TRAFFIC_TOPIC,
          messages: [
            {
              key: event.tenantId,
              value: JSON.stringify(event),
            },
          ],
        }),
      )
      .catch((error) => {
        this.connected = false;
        this.log?.warn({ err: error }, 'Analytics event dropped');
      });
  }

  async disconnect() {
    if (this.connected) {
      await this.producer.disconnect();
      this.connected = false;
    }
  }
}
