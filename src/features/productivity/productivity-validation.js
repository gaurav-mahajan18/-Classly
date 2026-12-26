export const TIMER_MODES = Object.freeze({
  focus: { label: 'Focus', defaultMinutes: 25 },
  shortBreak: { label: 'Short break', defaultMinutes: 5 },
  longBreak: { label: 'Long break', defaultMinutes: 15 },
});

export const isValidGoal = (value, maximum) => Number.isInteger(Number(value)) && Number(value) >= 1 && Number(value) <= maximum;

export const getSessionDate = (session) => {
  if (typeof session?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(session.date)) return session.date;
  const date = new Date(session?.startedAt || session?.createdAt || '');
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

export const getStudyStreak = (sessions = [], referenceDate = new Date()) => {
  const dates = new Set(sessions.map(getSessionDate).filter(Boolean));
  const cursor = new Date(referenceDate);
  cursor.setHours(0, 0, 0, 0);
  let streak = 0;
  while (dates.has(getSessionDate({ date: `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}` }))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
};

export const getProductivityStats = (sessions = [], referenceDate = new Date()) => {
  const today = getSessionDate({ startedAt: referenceDate });
  const totalMinutes = sessions.reduce((sum, session) => sum + Number(session.durationMinutes || 0), 0);
  return {
    totalSessions: sessions.length,
    totalMinutes,
    todayMinutes: sessions.filter((session) => getSessionDate(session) === today).reduce((sum, session) => sum + Number(session.durationMinutes || 0), 0),
    streak: getStudyStreak(sessions, referenceDate),
  };
};
