import { summarizeAttendanceRecords } from '../attendance/attendance-calculations.js';
import { daysRemaining } from '../exams/exam-validation.js';
import { getTaskStats } from '../planner/planner-validation.js';
import { calculateSubjectProgress } from '../syllabus/syllabus-validation.js';
import { getSessionDate, getStudyStreak } from '../productivity/productivity-validation.js';

const isoDate = (date) => {
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return '';
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
};
const startOfWeek = (date) => { const value = new Date(date); value.setHours(0, 0, 0, 0); value.setDate(value.getDate() - ((value.getDay() + 6) % 7)); return value; };
const minutesOfSession = (session) => Number(session.durationMinutes ?? session.minutes ?? 0);
const sessionDate = (session) => getSessionDate(session);
const round = (value) => Math.round(Number(value) * 10) / 10;

export const getCurrentStudyStreak = getStudyStreak;

export const buildDashboardData = (collections, settings = {}, referenceDate = new Date()) => {
  const subjects = Array.isArray(collections.subjects) ? collections.subjects : [];
  const attendanceRecords = Array.isArray(collections.attendanceRecords) ? collections.attendanceRecords : [];
  const tasks = Array.isArray(collections.tasks) ? collections.tasks : [];
  const exams = Array.isArray(collections.exams) ? collections.exams : [];
  const timetableEntries = Array.isArray(collections.timetableEntries) ? collections.timetableEntries : [];
  const units = Array.isArray(collections.syllabusUnits) ? collections.syllabusUnits : [];
  const topics = Array.isArray(collections.syllabusTopics) ? collections.syllabusTopics : [];
  const sessions = Array.isArray(collections.studySessions) ? collections.studySessions : [];
  const target = Number(settings.attendanceTarget ?? 75);
  const attendance = summarizeAttendanceRecords(attendanceRecords, Number.isFinite(target) ? target : 75);
  const taskStats = getTaskStats(tasks, referenceDate);
  const syllabusCompletion = topics.length ? (topics.filter((topic) => topic.status === 'completed').length / topics.length) * 100 : 0;
  const upcomingExams = exams.filter((exam) => { const remaining = daysRemaining(exam.examDate, referenceDate); return remaining !== null && remaining >= 0; }).sort((a, b) => a.examDate.localeCompare(b.examDate));
  const today = isoDate(referenceDate);
  const dayKey = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][referenceDate.getDay()];
  const subjectAttendance = subjects.map((subject) => ({ subject, summary: summarizeAttendanceRecords(attendanceRecords.filter((record) => record.subjectId === subject.id), target) })).filter((item) => item.summary.totalRecords > 0);
  const subjectSyllabus = subjects.map((subject) => ({ subject, progress: calculateSubjectProgress(subject.id, units, topics) })).filter((item) => units.some((unit) => unit.subjectId === item.subject.id));
  const weekStart = startOfWeek(referenceDate);
  const weeklyStudy = Array.from({ length: 7 }, (_, index) => { const date = new Date(weekStart); date.setDate(date.getDate() + index); const key = isoDate(date); return { date: key, label: date.toLocaleDateString(undefined, { weekday: 'short' }), hours: round(sessions.filter((session) => sessionDate(session) === key).reduce((sum, session) => sum + minutesOfSession(session), 0) / 60) }; });
  const monthlyStudy = Array.from({ length: 6 }, (_, index) => { const date = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - (5 - index), 1); const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`; return { key, label: date.toLocaleDateString(undefined, { month: 'short' }), hours: round(sessions.filter((session) => sessionDate(session).startsWith(key)).reduce((sum, session) => sum + minutesOfSession(session), 0) / 60) }; });
  const allActivities = [...subjects, ...tasks, ...exams, ...attendanceRecords, ...topics];
  const recentActivities = allActivities.map((record) => ({ ...record, activityDate: record.updatedAt || record.createdAt || record.date || record.deadline || record.examDate })).filter((record) => record.activityDate).sort((a, b) => new Date(b.activityDate) - new Date(a.activityDate)).slice(0, 6);
  return { subjects, attendance, taskStats, upcomingExams, syllabusCompletion, totalStudyHours: round(sessions.reduce((sum, session) => sum + minutesOfSession(session), 0) / 60), currentStudyStreak: getStudyStreak(sessions, referenceDate), today, dayKey, todayEntries: timetableEntries.filter((entry) => entry.day === dayKey && !entry.cancelled).sort((a, b) => String(a.startTime).localeCompare(String(b.startTime))), todayTasks: tasks.filter((task) => task.deadline === today && task.status !== 'completed'), subjectAttendance, subjectSyllabus, weeklyStudy, monthlyStudy, recentActivities, activityCount: allActivities.length, academic: { attendance: attendance.percentage, taskCompletion: taskStats.total ? (taskStats.completed / taskStats.total) * 100 : 0, syllabus: syllabusCompletion } };
};
