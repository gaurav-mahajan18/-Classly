const VALID_STATUSES = new Set(['present', 'absent', 'cancelled']);

export const ATTENDANCE_STATUSES = Object.freeze(['present', 'absent', 'cancelled']);

const isIsoDate = (value) => typeof value === 'string'
  && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && !Number.isNaN(new Date(value + 'T00:00:00Z').getTime());

const normalizeTarget = (target) => {
  const numericTarget = Number(target);
  if (!Number.isFinite(numericTarget) || numericTarget < 1 || numericTarget > 100) {
    throw new RangeError('Attendance target must be between 1 and 100.');
  }
  return numericTarget;
};

const isValidRecord = (record) => (
  record
  && typeof record === 'object'
  && typeof record.id === 'string'
  && typeof record.subjectId === 'string'
  && record.subjectId.trim() !== ''
  && isIsoDate(record.date)
  && VALID_STATUSES.has(record.status)
);

export const calculateSafeAbsences = (attended, eligible, target) => {
  const normalizedTarget = normalizeTarget(target);
  const safeAbsences = Math.floor((100 * Number(attended) / normalizedTarget) - Number(eligible));
  return Math.max(0, safeAbsences);
};

export const calculateRequiredPresent = (attended, eligible, target) => {
  const normalizedTarget = normalizeTarget(target);
  const normalizedAttended = Number(attended);
  const normalizedEligible = Number(eligible);

  if (normalizedEligible === 0 || normalizedAttended >= normalizedEligible) return 0;
  if (normalizedTarget === 100) return Infinity;

  const required = Math.ceil(
    (normalizedTarget * normalizedEligible - 100 * normalizedAttended)
    / (100 - normalizedTarget),
  );

  return Math.max(0, required);
};

export const calculateAttendancePercentage = (attended, eligible) => {
  if (Number(eligible) <= 0) return 0;
  return (Number(attended) / Number(eligible)) * 100;
};

export const summarizeAttendanceRecords = (records = [], target = 75) => {
  const normalizedTarget = normalizeTarget(target);
  const invalidRecords = [];
  const validRecords = [];

  records.forEach((record) => {
    if (isValidRecord(record)) validRecords.push(record);
    else invalidRecords.push(record);
  });

  const attended = validRecords.filter((record) => record.status === 'present').length;
  const absent = validRecords.filter((record) => record.status === 'absent').length;
  const cancelled = validRecords.filter((record) => record.status === 'cancelled').length;
  const eligible = attended + absent;

  return {
    attended,
    absent,
    cancelled,
    eligible,
    totalRecords: records.length,
    invalidRecords: invalidRecords.length,
    percentage: calculateAttendancePercentage(attended, eligible),
    safeAbsences: calculateSafeAbsences(attended, eligible, normalizedTarget),
    requiredPresent: calculateRequiredPresent(attended, eligible, normalizedTarget),
    target: normalizedTarget,
  };
};

export const getAttendanceStatusLabel = (status) => ({
  present: 'Present',
  absent: 'Absent',
  cancelled: 'Cancelled',
}[status] ?? 'Unknown');

