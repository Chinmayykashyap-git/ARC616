import { openDB, DBSchema, IDBPDatabase } from 'idb';
import {
  ActiveWorkoutState,
  BodyMeasurement,
  BodyMetric,
  Exercise,
  LocalProgressPhoto,
  PersonalRecord,
  ProgressPhoto,
  RecoveryEntry,
  RoutineDay,
  SyncConflict,
  SyncLogEntry,
  SyncQueueItem,
  UserProfile,
  VitalEntry,
  VitalProfile,
  WorkoutSession,
  WorkoutSet,
} from '../types';

export interface Arc616DB extends DBSchema {
  USER_PROFILE: {
    key: string;
    value: UserProfile;
  };
  WORKOUT_HISTORY: {
    key: string;
    value: WorkoutSession;
    indexes: { 'by-cycle': number; 'by-started': string };
  };
  EXERCISE_LIBRARY: {
    key: string;
    value: Exercise;
  };
  WORKOUT_SETS: {
    key: string;
    value: WorkoutSet;
    indexes: { 'by-workout': string; 'by-exercise': string };
  };
  ROUTINES: {
    key: string;
    value: RoutineDay;
    indexes: { 'by-day': number };
  };
  PERSONAL_RECORDS: {
    key: string;
    value: PersonalRecord;
    indexes: { 'by-exercise': string };
  };
  BODY_METRICS: {
    key: string;
    value: BodyMetric;
    indexes: { 'by-date': string };
  };
  BODY_MEASUREMENTS: {
    key: string;
    value: BodyMeasurement;
    indexes: { 'by-date': string };
  };
  PROGRESS_PHOTOS: {
    key: string;
    value: ProgressPhoto;
    indexes: { 'by-date': string };
  };
  progressPhotos: {
    key: string;
    value: LocalProgressPhoto;
    indexes: { 'by-date': string };
  };
  RECOVERY_LOG: {
    key: string;
    value: RecoveryEntry;
    indexes: { 'by-date': string };
  };
  SYNC_LOG: {
    key: string;
    value: SyncLogEntry;
  };
  VITAL_PROFILES: {
    key: string;
    value: VitalProfile;
  };
  VITAL_ENTRIES: {
    key: string;
    value: VitalEntry;
    indexes: { 'by-profile': string; 'by-recorded': string };
  };
  sync_queue: {
    key: string;
    value: SyncQueueItem;
    indexes: { 'by-table': string };
  };
  sync_conflicts: {
    key: string;
    value: SyncConflict;
  };
  active_workout: {
    key: string;
    value: ActiveWorkoutState;
  };
  app_meta: {
    key: string;
    value: { key: string; value: string };
  };
}

const DB_NAME = 'arc616-command-centre-v1';
const DB_VERSION = 3;

let dbPromise: Promise<IDBPDatabase<Arc616DB>> | null = null;

export function getDB(): Promise<IDBPDatabase<Arc616DB>> {
  if (!dbPromise) {
    dbPromise = openDB<Arc616DB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('USER_PROFILE')) {
          db.createObjectStore('USER_PROFILE', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('WORKOUT_HISTORY')) {
          const store = db.createObjectStore('WORKOUT_HISTORY', { keyPath: 'id' });
          store.createIndex('by-cycle', 'cycleNumber');
          store.createIndex('by-started', 'startedAt');
        }
        if (!db.objectStoreNames.contains('EXERCISE_LIBRARY')) {
          db.createObjectStore('EXERCISE_LIBRARY', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('WORKOUT_SETS')) {
          const store = db.createObjectStore('WORKOUT_SETS', { keyPath: 'id' });
          store.createIndex('by-workout', 'workoutId');
          store.createIndex('by-exercise', 'exerciseId');
        }
        if (!db.objectStoreNames.contains('ROUTINES')) {
          const store = db.createObjectStore('ROUTINES', { keyPath: 'id' });
          store.createIndex('by-day', 'dayNumber');
        }
        if (!db.objectStoreNames.contains('PERSONAL_RECORDS')) {
          const store = db.createObjectStore('PERSONAL_RECORDS', { keyPath: 'id' });
          store.createIndex('by-exercise', 'exerciseId');
        }
        if (!db.objectStoreNames.contains('BODY_METRICS')) {
          const store = db.createObjectStore('BODY_METRICS', { keyPath: 'id' });
          store.createIndex('by-date', 'date');
        }
        if (!db.objectStoreNames.contains('BODY_MEASUREMENTS')) {
          const store = db.createObjectStore('BODY_MEASUREMENTS', { keyPath: 'id' });
          store.createIndex('by-date', 'date');
        }
        if (!db.objectStoreNames.contains('PROGRESS_PHOTOS')) {
          const store = db.createObjectStore('PROGRESS_PHOTOS', { keyPath: 'id' });
          store.createIndex('by-date', 'date');
        }
        if (!db.objectStoreNames.contains('progressPhotos')) {
          const store = db.createObjectStore('progressPhotos', { keyPath: 'id' });
          store.createIndex('by-date', 'date');
        }
        if (!db.objectStoreNames.contains('RECOVERY_LOG')) {
          const store = db.createObjectStore('RECOVERY_LOG', { keyPath: 'id' });
          store.createIndex('by-date', 'date');
        }
        if (!db.objectStoreNames.contains('SYNC_LOG')) {
          db.createObjectStore('SYNC_LOG', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('VITAL_PROFILES')) {
          db.createObjectStore('VITAL_PROFILES', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('VITAL_ENTRIES')) {
          const store = db.createObjectStore('VITAL_ENTRIES', { keyPath: 'id' });
          store.createIndex('by-profile', 'profileId');
          store.createIndex('by-recorded', 'recordedAt');
        }
        if (!db.objectStoreNames.contains('sync_queue')) {
          const store = db.createObjectStore('sync_queue', { keyPath: 'queueId' });
          store.createIndex('by-table', 'table');
        }
        if (!db.objectStoreNames.contains('sync_conflicts')) {
          db.createObjectStore('sync_conflicts', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('active_workout')) {
          db.createObjectStore('active_workout', { keyPath: 'workoutId' });
        }
        if (!db.objectStoreNames.contains('app_meta')) {
          db.createObjectStore('app_meta', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

export function generateUUID(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
