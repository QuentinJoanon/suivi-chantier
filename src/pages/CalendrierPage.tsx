import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCalendarDays, formatDateISO, getMonthName, isWeekendDay } from '../utils/date';
import { getEntriesForMonth } from '../services/storage';
import type { DayEntry } from '../types';
import './CalendrierPage.css';

const DAYS_HEADER = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

// Structure pour regrouper les entrées d'un jour
interface DaySummary {
  entries: DayEntry[];
  totalHours: number;
  hasWork: boolean;
  hasConge: boolean;
  hasMaladie: boolean;
}

export function CalendrierPage() {
  const navigate = useNavigate();
  const today = new Date();
  const [currentYear, setCurrentYear] = useState(today.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(today.getMonth());

  const calendarDays = useMemo(() => getCalendarDays(currentYear, currentMonth), [currentYear, currentMonth]);

  // Grouper les entrées par date
  const entriesByDate = useMemo(() => {
    const map = new Map<string, DaySummary>();
    const monthEntries = getEntriesForMonth(currentYear, currentMonth);

    monthEntries.forEach(entry => {
      const existing = map.get(entry.date) || {
        entries: [],
        totalHours: 0,
        hasWork: false,
        hasConge: false,
        hasMaladie: false,
      };

      existing.entries.push(entry);
      if (entry.type === 'Travail' && entry.hours) {
        existing.totalHours += entry.hours;
        existing.hasWork = true;
      }
      if (entry.type === 'Congé') existing.hasConge = true;
      if (entry.type === 'Maladie') existing.hasMaladie = true;

      map.set(entry.date, existing);
    });

    return map;
  }, [currentYear, currentMonth]);

  const goToPreviousMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear(y => y - 1);
    } else {
      setCurrentMonth(m => m - 1);
    }
  };

  const goToNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear(y => y + 1);
    } else {
      setCurrentMonth(m => m + 1);
    }
  };

  const handleDayClick = (dateStr: string) => {
    navigate(`/?date=${dateStr}`);
  };

  const formatHours = (hours: number): string => {
    const h = Math.floor(hours);
    const m = Math.round((hours - h) * 60);
    if (m === 0) return `${h}h`;
    return `${h}h${m.toString().padStart(2, '0')}`;
  };

  const getDayClass = (date: Date, isCurrentMonth: boolean): string => {
    const dateStr = formatDateISO(date);
    const summary = entriesByDate.get(dateStr);
    const isToday = dateStr === formatDateISO(today);
    const isWeekend = isWeekendDay(date);

    const classes = ['calendar-day'];

    if (!isCurrentMonth) classes.push('other-month');
    if (isToday) classes.push('today');
    if (isWeekend) classes.push('weekend');

    if (summary) {
      classes.push('has-entry');
      // Priorité d'affichage: Travail > Congé > Maladie
      if (summary.hasWork) {
        classes.push('type-travail');
      } else if (summary.hasConge) {
        classes.push('type-congé');
      } else if (summary.hasMaladie) {
        classes.push('type-maladie');
      }
      // Indicateur multiple entrées
      if (summary.entries.length > 1) {
        classes.push('multi-entry');
      }
    } else if (isCurrentMonth && !isWeekend && date < today) {
      classes.push('missing');
    }

    return classes.join(' ');
  };

  const getDayContent = (date: Date): React.ReactNode => {
    const dateStr = formatDateISO(date);
    const summary = entriesByDate.get(dateStr);

    if (!summary) return null;

    const badges: React.ReactNode[] = [];

    // Afficher le total d'heures si travail
    if (summary.hasWork && summary.totalHours > 0) {
      badges.push(
        <span key="hours" className="day-hours">{formatHours(summary.totalHours)}</span>
      );
    }

    // Badges pour les autres types
    if (summary.hasConge) {
      badges.push(<span key="conge" className="day-badge conge">CP</span>);
    }
    if (summary.hasMaladie) {
      badges.push(<span key="mal" className="day-badge maladie">M</span>);
    }

    return <>{badges}</>;
  };

  // Calcul des stats du mois
  const stats = useMemo(() => {
    let totalHours = 0;
    let workDays = 0;
    let congeDays = 0;
    let maladieDays = 0;

    entriesByDate.forEach(summary => {
      totalHours += summary.totalHours;
      if (summary.hasWork) workDays++;
      if (summary.hasConge) congeDays++;
      if (summary.hasMaladie) maladieDays++;
    });

    return { totalHours, workDays, congeDays, maladieDays };
  }, [entriesByDate]);

  return (
    <div className="calendrier-page">
      <header className="page-header">
        <h1>Calendrier</h1>
      </header>

      <main className="page-content">
        {/* Navigation mois */}
        <div className="month-nav">
          <button onClick={goToPreviousMonth} className="month-nav-btn">
            <svg viewBox="0 0 24 24" fill="currentColor" width="24" height="24">
              <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/>
            </svg>
          </button>
          <h2 className="month-title">
            {getMonthName(currentMonth)} {currentYear}
          </h2>
          <button onClick={goToNextMonth} className="month-nav-btn">
            <svg viewBox="0 0 24 24" fill="currentColor" width="24" height="24">
              <path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/>
            </svg>
          </button>
        </div>

        {/* Grille calendrier */}
        <div className="calendar-grid">
          {DAYS_HEADER.map(day => (
            <div key={day} className="calendar-header">{day}</div>
          ))}

          {calendarDays.map(({ date, isCurrentMonth }) => (
            <button
              key={formatDateISO(date)}
              className={getDayClass(date, isCurrentMonth)}
              onClick={() => handleDayClick(formatDateISO(date))}
            >
              <span className="day-number">{date.getDate()}</span>
              {getDayContent(date)}
            </button>
          ))}
        </div>

        {/* Légende */}
        <div className="calendar-legend">
          <div className="legend-item">
            <span className="legend-color has-entry type-travail"></span>
            <span>Travaillé</span>
          </div>
          <div className="legend-item">
            <span className="legend-color has-entry type-congé"></span>
            <span>Congé</span>
          </div>
          <div className="legend-item">
            <span className="legend-color has-entry type-maladie"></span>
            <span>Maladie</span>
          </div>
          <div className="legend-item">
            <span className="legend-color missing"></span>
            <span>Non saisi</span>
          </div>
        </div>

        {/* Stats du mois */}
        <div className="month-stats">
          <div className="stat-item">
            <span className="stat-value">{formatHours(stats.totalHours)}</span>
            <span className="stat-label">Total heures</span>
          </div>
          <div className="stat-item">
            <span className="stat-value">{stats.workDays}</span>
            <span className="stat-label">Jours travaillés</span>
          </div>
          <div className="stat-item">
            <span className="stat-value">{stats.congeDays}</span>
            <span className="stat-label">Congés</span>
          </div>
          <div className="stat-item">
            <span className="stat-value">{stats.maladieDays}</span>
            <span className="stat-label">Maladie</span>
          </div>
        </div>
      </main>
    </div>
  );
}
