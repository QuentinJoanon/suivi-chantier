import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Navigation } from './components/Navigation';
import { SaisiePage } from './pages/SaisiePage';
import { CalendrierPage } from './pages/CalendrierPage';
import { ExportPage } from './pages/ExportPage';
import { GestionPage } from './pages/GestionPage';
import { ParametresPage } from './pages/ParametresPage';
import { syncFromSheet } from './services/googleSheets';
import './App.css';

function AppRoutes() {
  const [syncing, setSyncing] = useState(true);
  const [syncError, setSyncError] = useState(false);

  useEffect(() => {
    // Synchroniser depuis Google Sheets au démarrage
    const doSync = async () => {
      try {
        const result = await syncFromSheet();
        if (!result.success) {
          console.log('Sync depuis Sheet non disponible, utilisation du localStorage');
        } else {
          console.log(`Sync réussie: ${result.count} entrées chargées depuis le Sheet`);
        }
      } catch (error) {
        console.error('Erreur sync:', error);
        setSyncError(true);
      } finally {
        setSyncing(false);
      }
    };

    doSync();
  }, []);

  if (syncing) {
    return (
      <div className="sync-loading">
        <div className="sync-spinner"></div>
        <p>Synchronisation...</p>
      </div>
    );
  }

  return (
    <>
      {syncError && (
        <div className="sync-warning">Mode hors-ligne</div>
      )}
      <Routes>
        <Route path="/" element={<SaisiePage />} />
        <Route path="/calendrier" element={<CalendrierPage />} />
        <Route path="/export" element={<ExportPage />} />
        <Route path="/gestion" element={<GestionPage />} />
        <Route path="/parametres" element={<ParametresPage />} />
      </Routes>
      <Navigation />
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

export default App;
