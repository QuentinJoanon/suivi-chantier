import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DateSelector } from '../components/DateSelector';
import { EntryForm } from '../components/EntryForm';
import type { DayEntry } from '../types';
import { formatDateISO, isWeekendDay, getDayName } from '../utils/date';
import { getEntriesByDate, saveEntry, deleteEntry } from '../services/storage';
import { syncEntryToSheet, deleteEntryFromSheet } from '../services/googleSheets';
import './SaisiePage.css';

const TYPE_ICONS: Record<string, string> = {
  'Travail': '💼',
  'Congé': '🏖️',
  'Maladie': '🏥',
};

export function SaisiePage() {
  const [searchParams] = useSearchParams();
  const dateFromUrl = searchParams.get('date');
  const [selectedDate, setSelectedDate] = useState(dateFromUrl || formatDateISO(new Date()));
  const [entries, setEntries] = useState<DayEntry[]>([]);
  const [editingEntry, setEditingEntry] = useState<DayEntry | undefined>();
  const [showForm, setShowForm] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  // Mettre à jour la date quand l'URL change
  useEffect(() => {
    if (dateFromUrl) {
      setSelectedDate(dateFromUrl);
    }
  }, [dateFromUrl]);

  useEffect(() => {
    loadEntries();
    setShowForm(false);
    setEditingEntry(undefined);
  }, [selectedDate]);

  const loadEntries = () => {
    const dayEntries = getEntriesByDate(selectedDate);
    setEntries(dayEntries);
  };

  const handleSave = async (entry: DayEntry) => {
    setSaveStatus('saving');

    // Sauvegarder en local
    saveEntry(entry);

    // Tenter la synchronisation avec Google Sheets
    const result = await syncEntryToSheet(entry);

    if (result.success) {
      const syncedEntry = { ...entry, synced: true };
      saveEntry(syncedEntry);
    }

    setSaveStatus('saved');
    setShowForm(false);
    setEditingEntry(undefined);
    loadEntries();

    setTimeout(() => setSaveStatus('idle'), 2000);
  };

  const handleDelete = async (id: string) => {
    if (confirm('Supprimer cette entrée ?')) {
      // Supprimer en local
      deleteEntry(id);

      // Supprimer sur Google Sheets
      await deleteEntryFromSheet(id);

      setShowForm(false);
      setEditingEntry(undefined);
      loadEntries();
    }
  };

  const handleEdit = (entry: DayEntry) => {
    setEditingEntry(entry);
    setShowForm(true);
  };

  const handleAddNew = () => {
    setEditingEntry(undefined);
    setShowForm(true);
  };

  const handleCancel = () => {
    setShowForm(false);
    setEditingEntry(undefined);
  };

  const formatHours = (hours?: number): string => {
    if (!hours) return '';
    const h = Math.floor(hours);
    const m = Math.round((hours - h) * 60);
    if (m === 0) return `${h}h`;
    return `${h}h${m.toString().padStart(2, '0')}`;
  };

  const getTotalHours = (): number => {
    return entries
      .filter(e => e.type === 'Travail' && e.hours)
      .reduce((sum, e) => sum + (e.hours || 0), 0);
  };

  const isWeekend = isWeekendDay(selectedDate);

  return (
    <div className="saisie-page">
      <header className="page-header">
        <h1>Saisie du jour</h1>
      </header>

      <main className="page-content">
        <DateSelector
          selectedDate={selectedDate}
          onDateChange={setSelectedDate}
        />

        {isWeekend && entries.length === 0 && !showForm && (
          <div className="weekend-notice">
            <span className="weekend-icon">🏠</span>
            <p>C'est un {getDayName(selectedDate)} - normalement un jour de repos.</p>
            <p className="weekend-hint">Vous pouvez quand même saisir si vous avez travaillé.</p>
          </div>
        )}

        {/* Liste des entrées du jour */}
        {entries.length > 0 && !showForm && (
          <div className="entries-list">
            <div className="entries-header">
              <h2>Entrées du jour</h2>
              {getTotalHours() > 0 && (
                <span className="total-hours">Total: {formatHours(getTotalHours())}</span>
              )}
            </div>

            {entries.map(entry => (
              <div
                key={entry.id}
                className={`entry-card ${entry.type.toLowerCase()}`}
                onClick={() => handleEdit(entry)}
              >
                <div className="entry-icon">{TYPE_ICONS[entry.type]}</div>
                <div className="entry-content">
                  <div className="entry-type">{entry.type}</div>
                  {entry.type === 'Travail' && (
                    <>
                      <div className="entry-hours">{formatHours(entry.hours)}</div>
                      {entry.missions && (
                        <div className="entry-missions">{entry.missions}</div>
                      )}
                    </>
                  )}
                </div>
                <div className={`entry-sync ${entry.synced ? 'synced' : 'pending'}`}>
                  {entry.synced ? '✓' : '⏳'}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Bouton ajouter */}
        {!showForm && (
          <button className="add-entry-btn" onClick={handleAddNew}>
            <span className="add-icon">+</span>
            Ajouter une entrée
          </button>
        )}

        {/* Formulaire */}
        {showForm && (
          <div className="form-container">
            <h2>{editingEntry ? 'Modifier l\'entrée' : 'Nouvelle entrée'}</h2>
            <EntryForm
              selectedDate={selectedDate}
              existingEntry={editingEntry}
              onSave={handleSave}
              onCancel={handleCancel}
              onDelete={editingEntry ? () => handleDelete(editingEntry.id) : undefined}
            />
          </div>
        )}

        {/* Toast de sauvegarde */}
        {saveStatus === 'saving' && (
          <div className="save-toast saving">Enregistrement...</div>
        )}
        {saveStatus === 'saved' && (
          <div className="save-toast saved">✓ Enregistré</div>
        )}
        {saveStatus === 'error' && (
          <div className="save-toast error">Erreur de sauvegarde</div>
        )}
      </main>
    </div>
  );
}
