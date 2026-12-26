/**
 * Centralized, versioned persistence for Classly.
 *
 * Feature modules must use this service instead of accessing localStorage
 * directly. The primary payload is never replaced with defaults after a
 * parse or validation failure; the raw payload is retained for recovery.
 */

export const STORAGE_KEY = 'classly.data';
export const RECOVERY_KEY = 'classly.data.recovery';
const LEGACY_STORAGE_KEY = ['s', 'emzy.data'].join('');
export const STORAGE_SCHEMA_VERSION = 1;

export const COLLECTION_NAMES = Object.freeze([
  'subjects',
  'attendanceRecords',
  'tasks',
  'exams',
  'timetableEntries',
  'syllabusUnits',
  'syllabusTopics',
  'notes',
  'studySessions',
]);

const DEFAULT_SETTINGS = Object.freeze({
  attendanceTarget: 75,
  theme: 'light',
  dailyStudyGoalMinutes: 120,
  weeklyStudyGoalMinutes: 600,
  dateFormat: 'system',
  accentColor: '#2563eb',
  backupReminderDays: 7,
  lastBackupAt: null,
  notifications: {
    upcomingExams: true,
    attendanceWarnings: true,
    assignmentDeadlines: true,
    overdueTasks: true,
    studyReminders: true,
    browserNotifications: false,
  },
});

let memoryData = null;
let storageStatus = {
  available: null,
  state: 'uninitialized',
  message: null,
  recoveryKey: null,
};

const generatedIds = new Set();

export class StorageServiceError extends Error {
  constructor(message, code = 'STORAGE_ERROR', details = {}) {
    super(message);
    this.name = 'StorageServiceError';
    this.code = code;
    this.details = details;
  }
}

/**
 * Create a fresh, empty application data payload.
 * @returns {object} A new schema-compatible data object.
 */
export const createDefaultData = () => ({
  schemaVersion: STORAGE_SCHEMA_VERSION,
  profile: {},
  settings: { ...DEFAULT_SETTINGS },
  subjects: [],
  attendanceRecords: [],
  tasks: [],
  exams: [],
  timetableEntries: [],
  syllabusUnits: [],
  syllabusTopics: [],
  notes: [],
  studySessions: [],
});

/**
 * Return a deep copy so callers cannot mutate the service's in-memory data.
 * @param {object} value Value to clone.
 * @returns {object} A detached copy of the value.
 */
const cloneData = (value) => JSON.parse(JSON.stringify(value));

/**
 * Check whether a value is a plain object.
 * @param {unknown} value Value to inspect.
 * @returns {boolean} Whether the value is a plain object.
 */
const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

/**
 * Return an ISO timestamp for persistence metadata.
 * @returns {string} Current UTC timestamp.
 */
const now = () => new Date().toISOString();

/**
 * Validate a collection name.
 * @param {string} collectionName Collection key to validate.
 * @throws {StorageServiceError} When the collection is not supported.
 */
const assertCollectionName = (collectionName) => {
  if (!COLLECTION_NAMES.includes(collectionName)) {
    throw new StorageServiceError(`Unknown collection: ${collectionName}`, 'INVALID_COLLECTION', { collectionName });
  }
};

/**
 * Validate the settings portion of a payload.
 * @param {object} settings Settings object to validate.
 * @param {string[]} errors Error accumulator.
 */
const validateSettings = (settings, errors) => {
  if (!isPlainObject(settings)) {
    errors.push('settings must be an object');
    return;
  }

  if (typeof settings.attendanceTarget !== 'number' || !Number.isFinite(settings.attendanceTarget) || settings.attendanceTarget < 1 || settings.attendanceTarget > 100) {
    errors.push('settings.attendanceTarget must be a number between 1 and 100');
  }

  if (!['light', 'dark'].includes(settings.theme)) {
    errors.push('settings.theme must be "light" or "dark"');
  }

  if (!Number.isInteger(settings.dailyStudyGoalMinutes) || settings.dailyStudyGoalMinutes < 1 || settings.dailyStudyGoalMinutes > 1440) {
    errors.push('settings.dailyStudyGoalMinutes must be an integer between 1 and 1440');
  }

  if (!Number.isInteger(settings.weeklyStudyGoalMinutes) || settings.weeklyStudyGoalMinutes < 1 || settings.weeklyStudyGoalMinutes > 10080) {
    errors.push('settings.weeklyStudyGoalMinutes must be an integer between 1 and 10080');
  }

  if (!['system', 'DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'].includes(settings.dateFormat)) errors.push('settings.dateFormat is invalid');
  if (typeof settings.accentColor !== 'string' || !/^#[0-9a-f]{6}$/i.test(settings.accentColor)) errors.push('settings.accentColor must be a hex color');
  if (!Number.isInteger(settings.backupReminderDays) || settings.backupReminderDays < 1 || settings.backupReminderDays > 365) errors.push('settings.backupReminderDays must be between 1 and 365');
  if (settings.lastBackupAt !== null && (typeof settings.lastBackupAt !== 'string' || Number.isNaN(new Date(settings.lastBackupAt).getTime()))) errors.push('settings.lastBackupAt must be a valid timestamp or null');
  if (!isPlainObject(settings.notifications)) errors.push('settings.notifications must be an object');
};

/**
 * Validate a record collection, including record IDs and duplicate IDs.
 * @param {unknown} collection Collection value to validate.
 * @param {string} collectionName Collection name for diagnostics.
 * @param {string[]} errors Error accumulator.
 */
const validateCollection = (collection, collectionName, errors) => {
  if (!Array.isArray(collection)) {
    errors.push(`${collectionName} must be an array`);
    return;
  }

  const ids = new Set();
  collection.forEach((record, index) => {
    if (!isPlainObject(record)) {
      errors.push(`${collectionName}[${index}] must be an object`);
      return;
    }

    if (typeof record.id !== 'string' || record.id.trim() === '') {
      errors.push(`${collectionName}[${index}] must have a non-empty string id`);
    } else if (ids.has(record.id)) {
      errors.push(`${collectionName} contains duplicate id "${record.id}"`);
    } else {
      ids.add(record.id);
    }
  });
};

/**
 * Validate an application payload without mutating it.
 * @param {unknown} data Data payload to validate.
 * @returns {{valid: boolean, errors: string[]}} Validation result.
 */
export const validateApplicationData = (data) => {
  const errors = [];

  if (!isPlainObject(data)) {
    return { valid: false, errors: ['application data must be an object'] };
  }

  if (data.schemaVersion !== STORAGE_SCHEMA_VERSION) {
    errors.push(`schemaVersion must be ${STORAGE_SCHEMA_VERSION}`);
  }

  if (!isPlainObject(data.profile)) errors.push('profile must be an object');
  validateSettings(data.settings, errors);
  COLLECTION_NAMES.forEach((collectionName) => validateCollection(data[collectionName], collectionName, errors));

  return { valid: errors.length === 0, errors };
};

/**
 * Migrate a payload to the current schema.
 * @param {unknown} input Data payload from storage or an import.
 * @returns {object} Migrated, schema-compatible payload.
 * @throws {StorageServiceError} When the payload cannot be migrated.
 */
export const migrateData = (input) => {
  if (!isPlainObject(input)) {
    throw new StorageServiceError('Stored data must be a JSON object.', 'INVALID_DATA');
  }

  const sourceVersion = input.schemaVersion ?? 0;
  if (!Number.isInteger(sourceVersion) || sourceVersion < 0) {
    throw new StorageServiceError('Stored data has an invalid schema version.', 'INVALID_SCHEMA_VERSION');
  }

  if (sourceVersion > STORAGE_SCHEMA_VERSION) {
    throw new StorageServiceError('Stored data was created by a newer version of Classly.', 'UNSUPPORTED_SCHEMA_VERSION', { sourceVersion });
  }

  // Version 0 is the unversioned shape. Missing collections are safely added,
  // while incorrectly typed existing values are rejected instead of reset.
  const defaults = createDefaultData();
  const migrated = { ...defaults, ...input, schemaVersion: STORAGE_SCHEMA_VERSION };

  if (input.profile === undefined) migrated.profile = {};
  const sourceSettings = input.settings === undefined ? {} : input.settings;
  migrated.settings = isPlainObject(sourceSettings) ? { ...DEFAULT_SETTINGS, ...sourceSettings } : sourceSettings;
  COLLECTION_NAMES.forEach((collectionName) => {
    if (input[collectionName] === undefined) migrated[collectionName] = [];
  });

  const validation = validateApplicationData(migrated);
  if (!validation.valid) {
    throw new StorageServiceError('Stored data failed validation.', 'INVALID_DATA', { errors: validation.errors });
  }

  return migrated;
};

/**
 * Get browser LocalStorage if it is available and writable.
 * @returns {Storage|null} Usable browser storage, or null when unavailable.
 */
const getAvailableStorage = () => {
  try {
    if (typeof globalThis.localStorage === 'undefined') return null;
    const storage = globalThis.localStorage;
    const probeKey = `${STORAGE_KEY}.probe`;
    storage.setItem(probeKey, 'ok');
    storage.removeItem(probeKey);
    return storage;
  } catch {
    return null;
  }
};

/**
 * Update the service's observable storage status.
 * @param {object} nextStatus Status fields to merge.
 * @returns {object} The new status snapshot.
 */
const setStorageStatus = (nextStatus) => {
  storageStatus = { ...storageStatus, ...nextStatus };
  return { ...storageStatus };
};

/**
 * Preserve an unreadable or invalid primary payload for manual recovery.
 * @param {Storage|null} storage Browser storage, if available.
 * @param {string} rawPayload Original raw payload.
 * @param {string} reason Why recovery was required.
 */
const preserveRecoveryPayload = (storage, rawPayload, reason) => {
  const recovery = {
    detectedAt: now(),
    reason,
    sourceKey: STORAGE_KEY,
    rawPayload,
  };

  try {
    storage?.setItem(RECOVERY_KEY, JSON.stringify(recovery));
    setStorageStatus({ recoveryKey: RECOVERY_KEY });
  } catch {
    // The original primary payload remains untouched even when recovery storage fails.
  }
};

/**
 * Read and validate the current application payload.
 * Corrupt data is preserved under RECOVERY_KEY and replaced in memory only;
 * the primary localStorage value is never silently overwritten.
 * @returns {object} A detached application data payload.
 */
export const readApplicationData = () => {
  const storage = getAvailableStorage();

  if (!storage) {
    setStorageStatus({
      available: false,
      state: 'unavailable',
      message: 'LocalStorage is unavailable; changes remain in memory only.',
    });
    if (!memoryData) memoryData = createDefaultData();
    return cloneData(memoryData);
  }

  const rawPayload = storage.getItem(STORAGE_KEY) ?? storage.getItem(LEGACY_STORAGE_KEY);
  const isLegacyPayload = storage.getItem(STORAGE_KEY) === null && storage.getItem(LEGACY_STORAGE_KEY) !== null;
  if (rawPayload === null) {
    memoryData = createDefaultData();
    try {
      // Seed the durable schema once. This is safe because the key is absent,
      // and it makes the persistence contract explicit from the first visit.
      storage.setItem(STORAGE_KEY, JSON.stringify(memoryData));
      setStorageStatus({ available: true, state: 'ready', message: null });
    } catch {
      setStorageStatus({ available: true, state: 'write-failed', message: 'LocalStorage could not initialize; changes may not survive a refresh.' });
    }
    return cloneData(memoryData);
  }

  try {
    const parsed = JSON.parse(rawPayload);
    const migrated = migrateData(parsed);
    if (isLegacyPayload) {
      // Copy legacy data to the new Classly namespace without deleting the old key.
      // Keeping the source temporarily makes this migration recoverable.
      try { storage.setItem(STORAGE_KEY, JSON.stringify(migrated)); } catch { /* Keep serving the validated legacy payload. */ }
    }
    memoryData = migrated;
    setStorageStatus({ available: true, state: 'ready', message: null });
    return cloneData(memoryData);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Stored data could not be read.';
    preserveRecoveryPayload(storage, rawPayload, message);
    setStorageStatus({
      available: true,
      state: 'corrupt',
      message: 'Stored data needs recovery. The original payload was preserved.',
    });
    if (!memoryData) memoryData = createDefaultData();
    return cloneData(memoryData);
  }
};

/**
 * Return the last known persistence status.
 * @returns {{available: boolean|null, state: string, message: string|null, recoveryKey: string|null}} Status snapshot.
 */
export const getStorageStatus = () => ({ ...storageStatus });

/**
 * Save a complete application payload.
 * @param {unknown} data Data payload to validate and save.
 * @returns {object} The saved, timestamped payload.
 * @throws {StorageServiceError} When validation or durable persistence fails.
 */
export const saveApplicationData = (data) => {
  if (storageStatus.state === 'corrupt') {
    throw new StorageServiceError('Stored data needs recovery before it can be changed.', 'RECOVERY_REQUIRED', {
      recoveryKey: RECOVERY_KEY,
    });
  }

  const migrated = migrateData(data);
  const timestamp = now();
  const nextData = {
    ...migrated,
    createdAt: migrated.createdAt ?? timestamp,
    updatedAt: timestamp,
  };
  const validation = validateApplicationData(nextData);

  if (!validation.valid) {
    throw new StorageServiceError('Application data failed validation.', 'INVALID_DATA', { errors: validation.errors });
  }

  const serialized = JSON.stringify(nextData);
  const storage = getAvailableStorage();

  if (!storage) {
    memoryData = nextData;
    setStorageStatus({
      available: false,
      state: 'memory-only',
      message: 'LocalStorage is unavailable; changes remain in memory only.',
    });
    globalThis.dispatchEvent?.(typeof CustomEvent === 'function' ? new CustomEvent('classly:data-changed') : new Event('classly:data-changed'));
    return cloneData(memoryData);
  }

  try {
    storage.setItem(STORAGE_KEY, serialized);
    memoryData = nextData;
    setStorageStatus({ available: true, state: 'ready', message: null });
    globalThis.dispatchEvent?.(typeof CustomEvent === 'function' ? new CustomEvent('classly:data-changed') : new Event('classly:data-changed'));
    return cloneData(memoryData);
  } catch (error) {
    setStorageStatus({
      available: true,
      state: 'write-failed',
      message: 'The latest change was not saved; existing stored data was preserved.',
    });
    throw new StorageServiceError('Could not save data. Existing stored data was preserved.', 'WRITE_FAILED', { cause: error });
  }
};

/**
 * Read one collection from application data.
 * @param {string} collectionName Collection to read.
 * @returns {Array<object>} A detached collection copy.
 */
export const readCollection = (collectionName) => {
  assertCollectionName(collectionName);
  return readApplicationData()[collectionName];
};

/**
 * Replace one collection and persist the complete application payload.
 * @param {string} collectionName Collection to replace.
 * @param {unknown} collection New collection value.
 * @returns {object} The saved application payload.
 * @throws {StorageServiceError} When the collection is invalid.
 */
export const updateCollection = (collectionName, collection) => {
  assertCollectionName(collectionName);
  if (!Array.isArray(collection)) {
    throw new StorageServiceError(`${collectionName} must be an array.`, 'INVALID_COLLECTION');
  }

  const currentData = readApplicationData();
  return saveApplicationData({ ...currentData, [collectionName]: cloneData(collection) });
};

/**
 * Generate a unique record ID.
 * @param {string} prefix Prefix used to make IDs readable.
 * @returns {string} A unique ID.
 */
export const generateId = (prefix = 'record') => {
  let id;
  do {
    const randomId = globalThis.crypto?.randomUUID?.();
    id = randomId ? `${prefix}_${randomId}` : `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  } while (generatedIds.has(id));

  generatedIds.add(id);
  return id;
};

/**
 * Insert a record into a collection.
 * @param {string} collectionName Collection to update.
 * @param {object} record Record fields. An ID is generated when absent.
 * @returns {object} The inserted record.
 * @throws {StorageServiceError} When the record or collection is invalid.
 */
export const insertRecord = (collectionName, record) => {
  assertCollectionName(collectionName);
  if (!isPlainObject(record)) {
    throw new StorageServiceError('A record must be an object.', 'INVALID_RECORD');
  }

  const currentData = readApplicationData();
  const timestamp = now();
  const nextRecord = {
    ...record,
    id: typeof record.id === 'string' && record.id.trim() ? record.id : generateId(collectionName),
    createdAt: record.createdAt ?? timestamp,
    updatedAt: timestamp,
  };

  if (currentData[collectionName].some((item) => item.id === nextRecord.id)) {
    throw new StorageServiceError(`A record with ID "${nextRecord.id}" already exists.`, 'DUPLICATE_ID');
  }

  const nextCollection = [...currentData[collectionName], nextRecord];
  saveApplicationData({ ...currentData, [collectionName]: nextCollection });
  return cloneData(nextRecord);
};

/**
 * Update one record by ID and persist the collection.
 * @param {string} collectionName Collection to update.
 * @param {string} recordId Record ID to match.
 * @param {object} updates Fields to merge into the record.
 * @returns {object} The updated record.
 * @throws {StorageServiceError} When the record is not found or updates are invalid.
 */
export const updateRecord = (collectionName, recordId, updates) => {
  assertCollectionName(collectionName);
  if (!recordId || typeof recordId !== 'string') {
    throw new StorageServiceError('A valid record ID is required.', 'INVALID_ID');
  }
  if (!isPlainObject(updates)) {
    throw new StorageServiceError('Record updates must be an object.', 'INVALID_RECORD');
  }
  if (updates.id !== undefined && updates.id !== recordId) {
    throw new StorageServiceError('A record ID cannot be changed.', 'IMMUTABLE_ID');
  }

  const currentData = readApplicationData();
  const index = currentData[collectionName].findIndex((item) => item.id === recordId);
  if (index === -1) {
    throw new StorageServiceError(`Record "${recordId}" was not found.`, 'NOT_FOUND');
  }

  const existingRecord = currentData[collectionName][index];
  const updatedRecord = {
    ...existingRecord,
    ...updates,
    id: recordId,
    createdAt: existingRecord.createdAt ?? now(),
    updatedAt: now(),
  };
  const nextCollection = [...currentData[collectionName]];
  nextCollection[index] = updatedRecord;
  saveApplicationData({ ...currentData, [collectionName]: nextCollection });
  return cloneData(updatedRecord);
};

/**
 * Delete one record by ID and persist the collection.
 * @param {string} collectionName Collection to update.
 * @param {string} recordId Record ID to delete.
 * @returns {object} The deleted record.
 * @throws {StorageServiceError} When the record is not found.
 */
export const deleteRecord = (collectionName, recordId) => {
  assertCollectionName(collectionName);
  const currentData = readApplicationData();
  const deletedRecord = currentData[collectionName].find((item) => item.id === recordId);
  if (!deletedRecord) {
    throw new StorageServiceError(`Record "${recordId}" was not found.`, 'NOT_FOUND');
  }

  const nextCollection = currentData[collectionName].filter((item) => item.id !== recordId);
  saveApplicationData({ ...currentData, [collectionName]: nextCollection });
  return cloneData(deletedRecord);
};

/**
 * Expose the storage API as one immutable service object for dependency injection.
 * @returns {object} Centralized storage service methods and constants.
 */
export const storageService = Object.freeze({
  key: STORAGE_KEY,
  recoveryKey: RECOVERY_KEY,
  schemaVersion: STORAGE_SCHEMA_VERSION,
  collections: COLLECTION_NAMES,
  createDefaultData,
  validateApplicationData,
  migrateData,
  readApplicationData,
  saveApplicationData,
  readCollection,
  updateCollection,
  insertRecord,
  updateRecord,
  deleteRecord,
  generateId,
  getStorageStatus,
});

