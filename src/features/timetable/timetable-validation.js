export const DAY_KEYS = Object.freeze(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']);
export const DAY_LABELS = Object.freeze({
  monday: 'Monday',
  tuesday: 'Tuesday',
  wednesday: 'Wednesday',
  thursday: 'Thursday',
  friday: 'Friday',
  saturday: 'Saturday',
  sunday: 'Sunday',
});

export const isValidTime = (value) => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
export const timeToMinutes = (value) => {
  if (!isValidTime(value)) return null;
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
};
export const getTodayDayKey = (date = new Date()) => DAY_KEYS[(date.getDay() + 6) % 7];

export const hasTimeConflict = (candidate, entries, editingId = null) => {
  if (candidate.cancelled) return false;
  const start = timeToMinutes(candidate.startTime);
  const end = timeToMinutes(candidate.endTime);
  if (start === null || end === null || end <= start) return false;

  return entries.some((entry) => {
    if (entry.id === editingId || entry.cancelled || entry.day !== candidate.day) return false;
    const existingStart = timeToMinutes(entry.startTime);
    const existingEnd = timeToMinutes(entry.endTime);
    return existingStart !== null && existingEnd !== null && start < existingEnd && end > existingStart;
  });
};

export const validateTimetableEntry = (entry, subjects, entries = [], editingId = null) => {
  const errors = {};
  if (!subjects.some((subject) => subject.id === entry.subjectId)) errors.subjectId = 'Select a valid subject.';
  if (!DAY_KEYS.includes(entry.day)) errors.day = 'Select a valid day.';
  if (!isValidTime(entry.startTime)) errors.startTime = 'Enter a valid start time.';
  if (!isValidTime(entry.endTime)) errors.endTime = 'Enter a valid end time.';
  if (isValidTime(entry.startTime) && isValidTime(entry.endTime) && timeToMinutes(entry.endTime) <= timeToMinutes(entry.startTime)) errors.endTime = 'End time must be after start time.';
  if (entry.facultyName.length > 100) errors.facultyName = 'Faculty name must be 100 characters or fewer.';
  if (entry.classroom.length > 80) errors.classroom = 'Classroom must be 80 characters or fewer.';
  if (hasTimeConflict(entry, entries, editingId)) errors.conflict = 'This lecture overlaps another lecture on the same day.';
  return errors;
};

export const findFreePeriods = (entries, day, dayStart = '08:00', dayEnd = '18:00') => {
  const active = entries
    .filter((entry) => entry.day === day && !entry.cancelled && isValidTime(entry.startTime) && isValidTime(entry.endTime))
    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  const free = [];
  let cursor = timeToMinutes(dayStart);
  const endOfDay = timeToMinutes(dayEnd);
  active.forEach((entry) => {
    const start = timeToMinutes(entry.startTime);
    const end = timeToMinutes(entry.endTime);
    if (start > cursor) free.push({ startTime: minutesToTime(cursor), endTime: minutesToTime(start) });
    cursor = Math.max(cursor, end);
  });
  if (cursor < endOfDay) free.push({ startTime: minutesToTime(cursor), endTime: minutesToTime(endOfDay) });
  return free;
};

export const minutesToTime = (minutes) => String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');

