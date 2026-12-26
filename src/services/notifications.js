import { summarizeAttendanceRecords } from '../features/attendance/attendance-calculations.js';
import { daysRemaining } from '../features/exams/exam-validation.js';
import { isTaskOverdue } from '../features/planner/planner-validation.js';

export const getNotifications = (data, referenceDate = new Date()) => {
  const notifications = [];
  const preferences = data.settings?.notifications ?? {};
  const subjects = data.subjects ?? [];
  const currentDate = `${referenceDate.getFullYear()}-${String(referenceDate.getMonth() + 1).padStart(2, '0')}-${String(referenceDate.getDate()).padStart(2, '0')}`;
  if (preferences.upcomingExams !== false) (data.exams ?? []).forEach((exam) => { const days = daysRemaining(exam.examDate, referenceDate); if (days !== null && days >= 0 && days <= 7) notifications.push({ id: `exam-${exam.id}`, tone: 'primary', title: `${exam.name || 'Exam'} is coming up`, message: days === 0 ? 'Today' : `${days} day${days === 1 ? '' : 's'} remaining` }); });
  if (preferences.attendanceWarnings !== false) subjects.forEach((subject) => { const summary = summarizeAttendanceRecords((data.attendanceRecords ?? []).filter((record) => record.subjectId === subject.id), data.settings?.attendanceTarget ?? 75); if (summary.eligible && summary.percentage < summary.target) notifications.push({ id: `attendance-${subject.id}`, tone: 'warning', title: `${subject.name} attendance is below target`, message: `${summary.percentage.toFixed(1)}% / ${summary.target}% target` }); });
  if (preferences.assignmentDeadlines !== false) (data.tasks ?? []).forEach((task) => { if (task.status !== 'completed' && task.deadline === currentDate) notifications.push({ id: `deadline-${task.id}`, tone: 'warning', title: task.title || 'Task deadline', message: 'Due today' }); });
  if (preferences.overdueTasks !== false) (data.tasks ?? []).filter((task) => isTaskOverdue(task, referenceDate)).forEach((task) => notifications.push({ id: `overdue-${task.id}`, tone: 'danger', title: `${task.title || 'Task'} is overdue`, message: `Deadline was ${task.deadline}` }));
  return notifications;
};
