import { useState, useEffect } from 'react';
import type { DayEntry, EntryType } from '../types';
import { getConfig } from '../services/storage';
import { DurationSelector } from './DurationSelector';
import './EntryForm.css';

interface EntryFormProps {
  selectedDate: string;
  existingEntry?: DayEntry;
  onSave: (entry: DayEntry) => void;
  onCancel?: () => void;
  onDelete?: () => void;
}

const ENTRY_TYPES: { value: EntryType; label: string; icon: string }[] = [
  { value: 'Travail', label: 'Travaillé', icon: '💼' },
  { value: 'Congé', label: 'Congé', icon: '🏖️' },
  { value: 'Maladie', label: 'Maladie', icon: '🏥' },
];

export function EntryForm({ selectedDate, existingEntry, onSave, onCancel, onDelete }: EntryFormProps) {
  const [type, setType] = useState<EntryType>('Travail');
  const [hours, setHours] = useState<number>(8);
  const [missions, setMissions] = useState('');

  useEffect(() => {
    if (existingEntry) {
      setType(existingEntry.type);
      setHours(existingEntry.hours || 8);
      setMissions(existingEntry.missions || '');
    } else {
      setType('Travail');
      setHours(8);
      setMissions('');
    }
  }, [existingEntry]);

  const handleSubmit = () => {
    const config = getConfig();
    const entry: DayEntry = {
      id: existingEntry?.id || `${selectedDate}-${Date.now()}`,
      date: selectedDate,
      type,
      hours: type === 'Travail' ? hours : undefined,
      missions: type === 'Travail' ? missions : undefined,
      employee: config.nomSalarie || '', // Identité du salarié
      synced: false,
      createdAt: existingEntry?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    onSave(entry);
  };

  return (
    <div className="entry-form">
      {/* Type de journée */}
      <div className="form-section">
        <label className="form-label">Type</label>
        <div className="type-buttons">
          {ENTRY_TYPES.map(({ value, label, icon }) => (
            <button
              key={value}
              type="button"
              className={`type-btn ${type === value ? 'active' : ''}`}
              onClick={() => setType(value)}
            >
              <span className="type-icon">{icon}</span>
              <span className="type-label">{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Durée (si Travail) */}
      {type === 'Travail' && (
        <div className="form-section">
          <label className="form-label">Durée</label>
          <DurationSelector
            value={hours}
            onChange={setHours}
            min={0.25}
            max={12}
          />
        </div>
      )}

      {/* Missions (si Travail) */}
      {type === 'Travail' && (
        <div className="form-section">
          <label className="form-label">Missions / Travaux</label>
          <textarea
            className="missions-input"
            value={missions}
            onChange={(e) => setMissions(e.target.value)}
            placeholder="Décrivez les travaux réalisés..."
            rows={3}
          />
        </div>
      )}

      {/* Boutons d'action */}
      <div className="form-actions">
        {onCancel && (
          <button type="button" className="cancel-btn" onClick={onCancel}>
            Annuler
          </button>
        )}
        {existingEntry && onDelete && (
          <button type="button" className="delete-btn" onClick={onDelete}>
            Supprimer
          </button>
        )}
        <button
          type="button"
          className="save-btn"
          onClick={handleSubmit}
        >
          {existingEntry ? 'Modifier' : 'Ajouter'}
        </button>
      </div>
    </div>
  );
}
