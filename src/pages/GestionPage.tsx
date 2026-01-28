import { useState, useEffect } from 'react';
import { fetchGlobalEntriesFromSheet } from '../services/googleSheets';
import type { DayEntry } from '../types';
import './GestionPage.css';

export function GestionPage() {
  const [entries, setEntries] = useState<DayEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchGlobalEntriesFromSheet();
      console.log('Données Gestion reçues:', data); // Log pour débogage
      
      if (data) {
        // Trier par date décroissante (plus sûr avec getTime)
        const sorted = [...data].sort((a, b) => {
          return new Date(b.date).getTime() - new Date(a.date).getTime();
        });
        setEntries(sorted);
      } else {
        setError('Impossible de récupérer les données. Vérifiez votre Token Patron.');
      }
    } catch (err) {
      console.error('Erreur chargement gestion:', err);
      setError('Erreur technique lors du chargement.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Grouper par employé pour les stats rapides
  const statsByEmployee = entries.reduce((acc, entry) => {
    const name = entry.employee || 'Inconnu';
    if (!acc[name]) acc[name] = 0;
    if (entry.type === 'Travail') acc[name] += entry.hours || 0;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="gestion-page">
      <header className="page-header">
        <h1>Gestion Globale</h1>
        <button onClick={loadData} className="refresh-btn" disabled={isLoading}>
          {isLoading ? '...' : '🔄'}
        </button>
      </header>

      <main className="page-content">
        {error && <div className="error-message">{error}</div>}

        {/* Résumé rapide */}
        <section className="stats-section">
          <h2>Heures par salarié</h2>
          <div className="stats-grid">
            {Object.entries(statsByEmployee).map(([name, hours]) => (
              <div key={name} className="stat-card">
                <span className="stat-name">{name}</span>
                <span className="stat-value">{hours}h</span>
              </div>
            ))}
          </div>
        </section>

        {/* Liste des dernières activités */}
        <section className="activities-section">
          <h2>Dernières activités</h2>
          <div className="activity-list">
            {entries.slice(0, 50).map((entry) => (
              <div key={entry.id} className="activity-item">
                <div className="activity-info">
                  <span className="activity-employee">{entry.employee}</span>
                  <span className="activity-date">{new Date(entry.date).toLocaleDateString()}</span>
                </div>
                <div className="activity-details">
                  <span className={`activity-type ${entry.type.toLowerCase()}`}>
                    {entry.type}
                  </span>
                  {entry.hours && <span className="activity-hours">{entry.hours}h</span>}
                </div>
                {entry.missions && (
                  <p className="activity-missions">{entry.missions}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
