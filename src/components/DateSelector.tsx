import { formatDate, getNextDay, getPreviousDay, formatDateISO } from '../utils/date';
import './DateSelector.css';

interface DateSelectorProps {
  selectedDate: string;
  onDateChange: (date: string) => void;
}

export function DateSelector({ selectedDate, onDateChange }: DateSelectorProps) {
  const today = formatDateISO(new Date());
  const isToday = selectedDate === today;

  return (
    <div className="date-selector">
      <button
        className="date-nav-btn"
        onClick={() => onDateChange(getPreviousDay(selectedDate))}
        aria-label="Jour précédent"
      >
        <svg viewBox="0 0 24 24" fill="currentColor" width="24" height="24">
          <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/>
        </svg>
      </button>

      <div className="date-display">
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => onDateChange(e.target.value)}
          className="date-input"
        />
        <div className="date-text">
          <span className="date-day">{formatDate(selectedDate, 'EEEE')}</span>
          <span className="date-full">{formatDate(selectedDate, 'd MMMM yyyy')}</span>
        </div>
        {isToday && <span className="today-badge">Aujourd'hui</span>}
      </div>

      <button
        className="date-nav-btn"
        onClick={() => onDateChange(getNextDay(selectedDate))}
        aria-label="Jour suivant"
      >
        <svg viewBox="0 0 24 24" fill="currentColor" width="24" height="24">
          <path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/>
        </svg>
      </button>
    </div>
  );
}
