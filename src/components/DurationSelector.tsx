import './DurationSelector.css';

interface DurationSelectorProps {
  value: number;
  onChange: (hours: number) => void;
  min?: number;
  max?: number;
}

export function DurationSelector({
  value,
  onChange,
  min = 0.25,
  max = 12
}: DurationSelectorProps) {
  // Génère les options par tranches de 15 minutes
  const options: number[] = [];
  for (let h = min; h <= max; h += 0.25) {
    options.push(h);
  }

  const formatDuration = (hours: number): string => {
    const h = Math.floor(hours);
    const m = Math.round((hours - h) * 60);
    if (h === 0) {
      return `${m} min`;
    }
    if (m === 0) {
      return `${h}h`;
    }
    return `${h}h${m.toString().padStart(2, '0')}`;
  };

  const decrease = () => {
    const newValue = value - 0.25;
    if (newValue >= min) {
      onChange(newValue);
    }
  };

  const increase = () => {
    const newValue = value + 0.25;
    if (newValue <= max) {
      onChange(newValue);
    }
  };

  return (
    <div className="duration-selector">
      <button
        type="button"
        className="duration-btn"
        onClick={decrease}
        disabled={value <= min}
      >
        −
      </button>

      <select
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="duration-select"
      >
        {options.map(opt => (
          <option key={opt} value={opt}>
            {formatDuration(opt)}
          </option>
        ))}
      </select>

      <button
        type="button"
        className="duration-btn"
        onClick={increase}
        disabled={value >= max}
      >
        +
      </button>
    </div>
  );
}
