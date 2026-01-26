import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  getWeek,
  isWeekend,
  parseISO,
  addDays,
  subDays,
  isSameMonth,
  startOfWeek,
  endOfWeek
} from 'date-fns';
import { fr } from 'date-fns/locale';

export function formatDate(date: Date | string, formatStr: string = 'dd/MM/yyyy'): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, formatStr, { locale: fr });
}

export function formatDateISO(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function toDate(dateStr: string): Date {
  return parseISO(dateStr);
}

export function getDaysInMonth(year: number, month: number): Date[] {
  const start = startOfMonth(new Date(year, month));
  const end = endOfMonth(new Date(year, month));
  return eachDayOfInterval({ start, end });
}

export function getWeekNumber(date: Date | string): number {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return getWeek(d, { weekStartsOn: 1, locale: fr });
}

export function isWeekendDay(date: Date | string): boolean {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return isWeekend(d);
}

export function getNextDay(dateStr: string): string {
  return formatDateISO(addDays(parseISO(dateStr), 1));
}

export function getPreviousDay(dateStr: string): string {
  return formatDateISO(subDays(parseISO(dateStr), 1));
}

export function isSameMonthAs(date1: string, date2: string): boolean {
  return isSameMonth(parseISO(date1), parseISO(date2));
}

export function getMonthName(month: number): string {
  const date = new Date(2024, month, 1);
  return format(date, 'MMMM', { locale: fr });
}

export function getDayName(date: Date | string): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, 'EEEE', { locale: fr });
}

export function getDayShortName(date: Date | string): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, 'EEE', { locale: fr });
}

// Pour la vue calendrier: obtenir les jours avec les jours du mois précédent/suivant pour remplir la grille
export function getCalendarDays(year: number, month: number): { date: Date; isCurrentMonth: boolean }[] {
  const monthStart = startOfMonth(new Date(year, month));
  const monthEnd = endOfMonth(new Date(year, month));

  // Commence le lundi de la semaine du 1er du mois
  const calendarStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  // Finit le dimanche de la semaine du dernier jour du mois
  const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });

  const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  return days.map(date => ({
    date,
    isCurrentMonth: isSameMonth(date, monthStart)
  }));
}

export function getWorkingDaysInMonth(year: number, month: number): number {
  const days = getDaysInMonth(year, month);
  return days.filter(d => !isWeekend(d)).length;
}
