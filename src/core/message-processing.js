// Singleton engine pemrosesan pesan — dedupe + queue dipakai index.js
// (wiring event) dan command diagnostik (baca stats). Dipisah supaya
// instance-nya bisa diakses modul lain tanpa bolak-balik lewat index.

import { messageQueue as queueConfig } from '../config.js';
import { MessageDeduplicator } from './message-deduplicator.js';
import { MessageQueue } from './message-queue.js';

export const messageDedup = new MessageDeduplicator({ ttlMs: queueConfig.dedupTtlMs });
export const messageQueue = new MessageQueue(queueConfig);