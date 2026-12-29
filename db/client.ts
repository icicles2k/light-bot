import { Redis } from 'ioredis';
import { MongoClient, type ObjectId } from 'mongodb';
import { env } from '../config.ts';

export const TYPES = ['UNBAN', 'UNMUTE', 'NOTE', 'VERBAL', 'WARN', 'MUTE', 'KICK', 'FILESTRIKE', 'BAN'] as const;
export type Type = (typeof TYPES)[number];

export interface Infraction {
  _id: string; guildId: string; type: Type; source: 'MANUAL' | 'AUTOMOD'; userId: string; moderatorId: string;
  reason: string; content?: string | null; duration?: number | null; endsAt?: Date | null; endNotified: boolean;
  createdAt: Date; expiresAt?: Date | null; purgeAt?: Date | null;
}
export interface Step { warns: number; action: 'MUTE' | 'KICK' | 'BAN'; duration?: number | null }
export interface Config {
  _id: string; disabled: string[]; severe: string[]; filtered: string[]; escalations: Step[];
  links?: string[]; linkFilter?: boolean;
}
export interface Pending { _id: string; guildId: string; word?: string; link?: string; severe?: boolean; suggestedBy: string; createdAt: Date }
export interface Strike { _id: string; guildId: string; userId: string; issuerId: string; reason: string; cleared: boolean; createdAt: Date }
export interface Reminder { _id: string; userId: string; channelId: string; text: string; at: Date }

export const mongo = new MongoClient(env.mongoUrl, { maxPoolSize: 10, minPoolSize: 2, compressors: ['zlib'], ignoreUndefined: true });
const base = mongo.db();

// Collection names and document shapes match the previous version, so existing data carries over.
export const Infractions = base.collection<Infraction>('infractions');
export const Configs = base.collection<Config>('guildconfigs');
export const Locks = base.collection<{ _id: string; guildId: string; previous: string; lockedBy: string }>('locks');
export const Afks = base.collection<{ _id?: ObjectId; guildId: string; userId: string; reason: string; since: Date }>('afks');
export const AltGroups = base.collection<{ _id?: ObjectId; guildId: string; ids: string[] }>('altgroups');
export const PendingWords = base.collection<Pending>('pendingwords');
export const PendingLinks = base.collection<Pending>('pendinglinks');
export const StaffStrikes = base.collection<Strike>('staffstrikes');
export const EventStrikes = base.collection<Strike>('eventstrikes');
export const Reminders = base.collection<Reminder>('reminders');
export const CustomRoles = base.collection<{ _id: string; roleId: string }>('customroles');

export const redis = new Redis(env.redisUrl, {
  lazyConnect: true,
  enableAutoPipelining: true,
  maxRetriesPerRequest: 1,
  commandTimeout: 2000
});
redis.on('error', (error) => console.error('Redis:', error.message));

export async function connect() {
  await Promise.all([mongo.connect(), redis.connect()]);
  await Promise.all([
    Infractions.createIndex({ guildId: 1, userId: 1, createdAt: 1 }),
    Infractions.createIndex({ type: 1, endNotified: 1, endsAt: 1 }),
    Infractions.createIndex({ purgeAt: 1 }, { expireAfterSeconds: 0 }),
    Afks.createIndex({ guildId: 1, userId: 1 }, { unique: true }),
    AltGroups.createIndex({ guildId: 1, ids: 1 }),
    PendingWords.createIndex({ guildId: 1, word: 1 }, { unique: true }),
    PendingLinks.createIndex({ guildId: 1, link: 1 }, { unique: true }),
    StaffStrikes.createIndex({ guildId: 1, userId: 1 }),
    EventStrikes.createIndex({ guildId: 1, userId: 1 })
  ]);
}

export async function disconnect() {
  await Promise.allSettled([mongo.close(), redis.quit()]);
}

