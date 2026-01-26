import { useState, useMemo } from 'react';
import { getEntriesForMonth, getConfig } from '../services/storage';
import { getMonthName, getWorkingDaysInMonth } from '../utils/date';
import { generateComptablePDF, generatePatronPDF } from '../services/pdfGenerator';
import './ExportPage.css';

export function ExportPage() {
  const today = new Date();
  const [selectedYear, setSelectedYear] = useState(today.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(today.getMonth());
  const [isGenerating, setIsGenerating] = useState(false);

  const config = useMemo(() => getConfig(), []);

  const entries = useMemo(
    () => getEntriesForMonth(selectedYear, selectedMonth),
    [selectedYear, selectedMonth]
  );

  const stats = useMemo(() => {
    const workEntries = entries.filter(e => e.type === 'Travail');
    const totalHours = workEntries.reduce((sum, e) => sum + (e.hours || 0), 0);
    const workDays = workEntries.length;
    const congeDays = entries.filter(e => e.type === 'Congé').length;
    const maladieDays = entries.filter(e => e.type === 'Maladie').length;

    const expectedWorkDays = getWorkingDaysInMonth(selectedYear, selectedMonth);
    const enteredDays = entries.length;
    const missingDays = expectedWorkDays - enteredDays;

    return {
      totalHours,
      workDays,
      congeDays,
      maladieDays,
      expectedWorkDays,
      enteredDays,
      missingDays: Math.max(0, missingDays)
    };
  }, [entries, selectedYear, selectedMonth]);

  const handleGenerateComptable = async () => {
    setIsGenerating(true);
    try {
      await generateComptablePDF(entries, selectedYear, selectedMonth);
    } catch (error) {
      console.error('Erreur génération PDF comptable:', error);
      alert('Erreur lors de la génération du PDF');
    }
    setIsGenerating(false);
  };

  const handleGeneratePatron = async () => {
    setIsGenerating(true);
    try {
      await generatePatronPDF(entries, selectedYear, selectedMonth);
    } catch (error) {
      console.error('Erreur génération PDF patron:', error);
      alert('Erreur lors de la génération du PDF');
    }
    setIsGenerating(false);
  };

  const monthOptions = Array.from({ length: 12 }, (_, i) => ({
    value: i,
    label: getMonthName(i)
  }));

  const yearOptions = Array.from({ length: 3 }, (_, i) => ({
    value: today.getFullYear() - 1 + i,
    label: (today.getFullYear() - 1 + i).toString()
  }));

  const monthNameCapitalized = getMonthName(selectedMonth).charAt(0).toUpperCase() + getMonthName(selectedMonth).slice(1);
  const emailSubject = encodeURIComponent(`Relevé d'activité - ${monthNameCapitalized} ${selectedYear}`);
  const emailBody = encodeURIComponent(`Bonjour,\n\nVeuillez trouver ci-joint mon relevé d'activité pour ${monthNameCapitalized} ${selectedYear}.\n\nCordialement,\n${config.nomSalarie || ''}`);

  const handleEmailComptable = () => {
    if (config.comptableEmail) {
      window.location.href = `mailto:${config.comptableEmail}?subject=${emailSubject}&body=${emailBody}`;
    }
  };

  const handleEmailPatron = (email: string) => {
    window.location.href = `mailto:${email}?subject=${emailSubject}&body=${emailBody}`;
  };

  const handleEmailAllPatrons = () => {
    const emails = config.patronContacts.map(p => p.email).filter(Boolean).join(',');
    if (emails) {
      window.location.href = `mailto:${emails}?subject=${emailSubject}&body=${emailBody}`;
    }
  };

  return (
    <div className="export-page">
      <header className="page-header">
        <h1>Export PDF</h1>
      </header>

      <main className="page-content">
        {/* Sélecteur de période */}
        <div className="period-selector">
          <label className="form-label">Période à exporter</label>
          <div className="period-inputs">
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="period-select"
            >
              {monthOptions.map(({ value, label }) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="period-select"
            >
              {yearOptions.map(({ value, label }) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Résumé du mois */}
        <div className="month-summary">
          <h3>Résumé de {getMonthName(selectedMonth)} {selectedYear}</h3>

          <div className="summary-grid">
            <div className="summary-item">
              <span className="summary-value">{stats.totalHours}h</span>
              <span className="summary-label">Total heures</span>
            </div>
            <div className="summary-item">
              <span className="summary-value">{stats.workDays}</span>
              <span className="summary-label">Jours travaillés</span>
            </div>
            <div className="summary-item">
              <span className="summary-value">{stats.congeDays}</span>
              <span className="summary-label">Congés</span>
            </div>
            <div className="summary-item">
              <span className="summary-value">{stats.maladieDays}</span>
              <span className="summary-label">Maladie</span>
            </div>
          </div>

          {stats.missingDays > 0 && (
            <div className="missing-warning">
              <span className="warning-icon">⚠️</span>
              <span>{stats.missingDays} jour(s) non saisi(s) ce mois</span>
            </div>
          )}

          {entries.length === 0 && (
            <div className="empty-notice">
              <span>Aucune entrée pour ce mois</span>
            </div>
          )}
        </div>

        {/* Boutons d'export */}
        <div className="export-buttons">
          <button
            className="export-btn comptable"
            onClick={handleGenerateComptable}
            disabled={isGenerating || entries.length === 0}
          >
            <div className="export-btn-icon">📊</div>
            <div className="export-btn-content">
              <span className="export-btn-title">PDF Comptable</span>
              <span className="export-btn-desc">Format calendrier (A4 Portrait)</span>
            </div>
          </button>

          <button
            className="export-btn patron"
            onClick={handleGeneratePatron}
            disabled={isGenerating || entries.length === 0}
          >
            <div className="export-btn-icon">📋</div>
            <div className="export-btn-content">
              <span className="export-btn-title">PDF Patron</span>
              <span className="export-btn-desc">Tableau missions (A4 Paysage)</span>
            </div>
          </button>
        </div>

        {/* Boutons d'envoi par email */}
        {(config.comptableEmail || config.patronContacts.length > 0) && (
          <div className="email-section">
            <h4>Envoyer par email</h4>
            <p className="email-hint">Téléchargez d'abord le PDF, puis cliquez pour ouvrir votre messagerie avec le destinataire pré-rempli.</p>

            <div className="email-buttons">
              {config.comptableEmail && (
                <button
                  className="email-btn comptable"
                  onClick={handleEmailComptable}
                  disabled={entries.length === 0}
                >
                  <span className="email-btn-icon">✉️</span>
                  <span className="email-btn-text">
                    <span className="email-btn-title">Envoyer au comptable</span>
                    <span className="email-btn-email">{config.comptableEmail}</span>
                  </span>
                </button>
              )}

              {config.patronContacts.length === 1 && config.patronContacts[0].email && (
                <button
                  className="email-btn patron"
                  onClick={() => handleEmailPatron(config.patronContacts[0].email)}
                  disabled={entries.length === 0}
                >
                  <span className="email-btn-icon">✉️</span>
                  <span className="email-btn-text">
                    <span className="email-btn-title">Envoyer au patron</span>
                    <span className="email-btn-email">
                      {config.patronContacts[0].name || config.patronContacts[0].email}
                    </span>
                  </span>
                </button>
              )}

              {config.patronContacts.length > 1 && (
                <>
                  <button
                    className="email-btn patron"
                    onClick={handleEmailAllPatrons}
                    disabled={entries.length === 0}
                  >
                    <span className="email-btn-icon">✉️</span>
                    <span className="email-btn-text">
                      <span className="email-btn-title">Envoyer à tous les patrons</span>
                      <span className="email-btn-email">{config.patronContacts.length} destinataires</span>
                    </span>
                  </button>

                  <div className="patron-individual-emails">
                    {config.patronContacts.filter(p => p.email).map(patron => (
                      <button
                        key={patron.id}
                        className="email-btn-small"
                        onClick={() => handleEmailPatron(patron.email)}
                        disabled={entries.length === 0}
                      >
                        {patron.name || patron.email}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Instructions */}
        <div className="export-instructions">
          <h4>Comment procéder</h4>
          <ol>
            <li>Téléchargez le PDF souhaité (comptable ou patron)</li>
            <li>Cliquez sur le bouton email correspondant</li>
            <li>Joignez le PDF téléchargé à l'email</li>
            <li>Envoyez !</li>
          </ol>
        </div>
      </main>
    </div>
  );
}
