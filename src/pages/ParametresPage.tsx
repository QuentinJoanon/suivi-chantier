import { useState, useEffect } from 'react';
import { getConfig, saveConfig, getEntries, getPendingSync } from '../services/storage';
import { syncPendingEntries } from '../services/googleSheets';
import type { AppConfig, PatronContact } from '../types';
import './ParametresPage.css';

export function ParametresPage() {
  const [config, setConfig] = useState<AppConfig>(getConfig());
  const [isSaving, setIsSaving] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [totalEntries, setTotalEntries] = useState(0);

  useEffect(() => {
    setPendingCount(getPendingSync().length);
    setTotalEntries(getEntries().length);
  }, []);

  const handleChange = (key: keyof AppConfig, value: string | boolean) => {
    const newConfig = { ...config, [key]: value };
    setConfig(newConfig);
  };

  const handleAddPatron = () => {
    const newPatron: PatronContact = {
      id: crypto.randomUUID(),
      name: '',
      email: ''
    };
    setConfig({ ...config, patronContacts: [...config.patronContacts, newPatron] });
  };

  const handleUpdatePatron = (id: string, field: 'name' | 'email', value: string) => {
    const updated = config.patronContacts.map(p =>
      p.id === id ? { ...p, [field]: value } : p
    );
    setConfig({ ...config, patronContacts: updated });
  };

  const handleRemovePatron = (id: string) => {
    const filtered = config.patronContacts.filter(p => p.id !== id);
    setConfig({ ...config, patronContacts: filtered });
  };

  const handleSave = () => {
    setIsSaving(true);
    saveConfig(config);
    setTimeout(() => setIsSaving(false), 500);
  };

  const handleSync = async () => {
    setIsSyncing(true);
    const result = await syncPendingEntries();
    setPendingCount(getPendingSync().length);
    setIsSyncing(false);
    alert(`Synchronisation terminée.\n${result.synced} entrée(s) synchronisée(s)\n${result.failed} échec(s)`);
  };

  const handleExportData = () => {
    const entries = getEntries();
    const dataStr = JSON.stringify(entries, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `suivi_chantier_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportData = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target?.result as string);
        if (Array.isArray(data)) {
          localStorage.setItem('suivi_chantier_entries', JSON.stringify(data));
          setTotalEntries(data.length);
          alert(`${data.length} entrées importées avec succès`);
        } else {
          alert('Format de fichier invalide');
        }
      } catch {
        alert('Erreur lors de la lecture du fichier');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="parametres-page">
      <header className="page-header">
        <h1>Paramètres</h1>
      </header>

      <main className="page-content">
        {/* Infos PDF */}
        <section className="settings-section">
          <h2>Informations PDF</h2>
          <p className="section-desc">
            Ces informations apparaîtront sur les relevés d'activité exportés.
          </p>

          <div className="form-group">
            <label className="form-label">Nom de l'entreprise</label>
            <input
              type="text"
              className="form-input"
              value={config.entreprise || ''}
              onChange={(e) => handleChange('entreprise', e.target.value)}
              placeholder="SARL. EXEMPLE"
            />
          </div>

          <div className="form-group">
            <label className="form-label">Nom du salarié</label>
            <input
              type="text"
              className="form-input"
              value={config.nomSalarie || ''}
              onChange={(e) => handleChange('nomSalarie', e.target.value)}
              placeholder="Prénom NOM"
            />
          </div>

          <button className="save-btn" onClick={handleSave} disabled={isSaving}>
            {isSaving ? 'Enregistré ✓' : 'Enregistrer'}
          </button>
        </section>

        {/* Google Sheets Config */}
        <section className="settings-section">
          <h2>Connexion Google Sheets</h2>
          <p className="section-desc">
            Configurez la connexion pour synchroniser vos données avec Google Sheets.
          </p>

          <div className="form-group">
            <label className="form-label">URL du script Google Apps</label>
            <input
              type="url"
              className="form-input"
              value={config.googleScriptUrl || ''}
              onChange={(e) => handleChange('googleScriptUrl', e.target.value)}
              placeholder="https://script.google.com/macros/s/..."
            />
          </div>

          <div className="form-group">
            <label className="form-label">Token secret (Employé)</label>
            <input
              type="password"
              className="form-input"
              value={config.secretToken || ''}
              onChange={(e) => handleChange('secretToken', e.target.value)}
              placeholder="Token pour la saisie"
            />
          </div>

          <div className="form-group">
            <label className="form-label">Token Patron (Admin)</label>
            <input
              type="password"
              className="form-input"
              value={config.tokenPatron || ''}
              onChange={(e) => handleChange('tokenPatron', e.target.value)}
              placeholder="Débloque la gestion globale"
            />
          </div>

          <button className="save-btn" onClick={handleSave} disabled={isSaving}>
            {isSaving ? 'Enregistré ✓' : 'Enregistrer'}
          </button>
        </section>

        {/* Synchronisation */}
        <section className="settings-section">
          <h2>Synchronisation</h2>
          <div className="sync-status">
            <div className="sync-info">
              <span className="sync-count">{pendingCount}</span>
              <span className="sync-label">entrée(s) en attente</span>
            </div>
            <button
              className="sync-btn"
              onClick={handleSync}
              disabled={isSyncing || pendingCount === 0 || !config.googleScriptUrl}
            >
              {isSyncing ? 'Synchronisation...' : 'Synchroniser maintenant'}
            </button>
          </div>
        </section>

        {/* Emails */}
        <section className="settings-section">
          <h2>Contacts</h2>

          <div className="form-group">
            <label className="form-label">Email comptable</label>
            <input
              type="email"
              className="form-input"
              value={config.comptableEmail || ''}
              onChange={(e) => handleChange('comptableEmail', e.target.value)}
              placeholder="comptable@example.com"
            />
          </div>

          <div className="form-group">
            <label className="form-label">Patrons / Employeurs</label>
            {config.patronContacts.length === 0 && (
              <p className="section-desc">Aucun patron configuré</p>
            )}
            <div className="patron-list">
              {config.patronContacts.map((patron) => (
                <div key={patron.id} className="patron-item">
                  <input
                    type="text"
                    className="form-input patron-name"
                    value={patron.name}
                    onChange={(e) => handleUpdatePatron(patron.id, 'name', e.target.value)}
                    placeholder="Nom"
                  />
                  <input
                    type="email"
                    className="form-input patron-email"
                    value={patron.email}
                    onChange={(e) => handleUpdatePatron(patron.id, 'email', e.target.value)}
                    placeholder="email@example.com"
                  />
                  <button
                    type="button"
                    className="remove-patron-btn"
                    onClick={() => handleRemovePatron(patron.id)}
                    title="Supprimer"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
            <button type="button" className="add-patron-btn" onClick={handleAddPatron}>
              + Ajouter un patron
            </button>
          </div>

          <button className="save-btn" onClick={handleSave} disabled={isSaving}>
            {isSaving ? 'Enregistré ✓' : 'Enregistrer'}
          </button>
        </section>

        {/* Sauvegarde */}
        <section className="settings-section">
          <h2>Sauvegarde des données</h2>
          <p className="section-desc">
            {totalEntries} entrée(s) stockée(s) localement.
          </p>

          <div className="backup-buttons">
            <button className="backup-btn export" onClick={handleExportData}>
              📥 Exporter (JSON)
            </button>
            <label className="backup-btn import">
              📤 Importer
              <input
                type="file"
                accept=".json"
                onChange={handleImportData}
                style={{ display: 'none' }}
              />
            </label>
          </div>
        </section>

        {/* Info app */}
        <section className="settings-section app-info">
          <h2>À propos</h2>
          <p>Suivi Chantier v1.0.0</p>
          <p className="section-desc">
            Application de suivi des heures de travail.
          </p>
        </section>
      </main>
    </div>
  );
}
