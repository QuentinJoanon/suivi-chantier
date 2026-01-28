import type { DayEntry } from '../types';
import { getConfig, addToPendingSync, removeFromPendingSync, getPendingSync, saveEntries } from './storage';

/**
 * Normalise une date au format YYYY-MM-DD
 * Gère les dates ISO (2026-01-23T23:00:00.000Z) et les dates simples
 */
function normalizeDate(dateValue: unknown): string {
  if (!dateValue) return '';

  const dateStr = String(dateValue);

  // Si c'est déjà au format YYYY-MM-DD, on le garde
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return dateStr;
  }

  // Si c'est une date ISO, on extrait la date locale
  if (dateStr.includes('T')) {
    const date = new Date(dateStr);
    // Utiliser la date locale (pas UTC) pour éviter le décalage de fuseau horaire
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  return dateStr;
}

interface SyncResult {
  success: boolean;
  error?: string;
}

export async function syncEntryToSheet(entry: DayEntry): Promise<SyncResult> {
  const config = getConfig();

  if (!config.googleScriptUrl || !config.secretToken) {
    // Pas configuré, on stocke en local uniquement
    addToPendingSync(entry);
    return { success: false, error: 'Google Sheets non configuré' };
  }

  try {
    await fetch(config.googleScriptUrl, {
      method: 'POST',
      mode: 'no-cors', // Google Apps Script nécessite no-cors
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        token: config.secretToken,
        action: 'addEntry',
        data: {
          id: entry.id,
          date: entry.date,
          employee: entry.employee, // Ajout du salarié
          type: entry.type,
          hours: entry.hours || '',
          missions: entry.missions || '',
        }
      }),
    });

    // Avec no-cors, on ne peut pas lire la réponse
    // On considère que c'est un succès si pas d'erreur réseau
    removeFromPendingSync(entry.id);
    return { success: true };
  } catch (error) {
    console.error('Erreur sync Google Sheets:', error);
    addToPendingSync(entry);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur réseau'
    };
  }
}

export async function syncPendingEntries(): Promise<{ synced: number; failed: number }> {
  const pending = getPendingSync();
  let synced = 0;
  let failed = 0;

  for (const entry of pending) {
    const result = await syncEntryToSheet(entry);
    if (result.success) {
      synced++;
    } else {
      failed++;
    }
  }

  return { synced, failed };
}

export async function deleteEntryFromSheet(id: string): Promise<SyncResult> {
  const config = getConfig();

  if (!config.googleScriptUrl || !config.secretToken) {
    return { success: false, error: 'Google Sheets non configuré' };
  }

  try {
    await fetch(config.googleScriptUrl, {
      method: 'POST',
      mode: 'no-cors',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        token: config.secretToken,
        action: 'deleteEntry',
        data: { id }
      }),
    });

    return { success: true };
  } catch (error) {
    console.error('Erreur suppression Google Sheets:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur réseau'
    };
  }
}

export async function fetchEntriesFromSheet(): Promise<DayEntry[] | null> {
  const config = getConfig();

  if (!config.googleScriptUrl || !config.secretToken) {
    return null;
  }

  try {
    const url = new URL(config.googleScriptUrl);
    url.searchParams.append('token', config.secretToken);
    url.searchParams.append('action', 'getEntries');
    
    // Filtrage par nom d'employé (si défini)
    if (config.nomSalarie) {
      url.searchParams.append('employeeName', config.nomSalarie);
    }

    const response = await fetch(url.toString());

    if (!response.ok) {
      throw new Error('Erreur serveur');
    }

    const data = await response.json();
    console.log('Données brutes du Sheet:', data.entries);
    return data.entries || [];
  } catch (error) {
    console.error('Erreur fetch Google Sheets:', error);
    return null;
  }
}

/**
 * Récupère TOUTES les entrées de TOUS les salariés (Mode Patron)
 */
export async function fetchGlobalEntriesFromSheet(): Promise<DayEntry[] | null> {
  const config = getConfig();

  if (!config.googleScriptUrl || !config.tokenPatron) {
    return null;
  }

  try {
    const url = new URL(config.googleScriptUrl);
    url.searchParams.append('token', config.tokenPatron); // Utilisation du token patron
    url.searchParams.append('action', 'getAllEntries');

    console.log('Appel Gestion Globale:', url.toString()); // DEBUG: Vérifier l'URL

    const response = await fetch(url.toString());

    if (!response.ok) {
      throw new Error('Erreur serveur');
    }

    const data = await response.json();
    return data.entries || [];
  } catch (error) {
    console.error('Erreur fetch Global Google Sheets:', error);
    return null;
  }
}

/**
 * Synchronise les données depuis Google Sheets (source de vérité)
 * Le Sheet est prioritaire sur le localStorage
 */
export async function syncFromSheet(): Promise<{ success: boolean; count: number }> {
  const sheetEntries = await fetchEntriesFromSheet();

  if (sheetEntries === null) {
    return { success: false, count: 0 };
  }

  // Convertir les entrées du Sheet au format local
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const formattedEntries: DayEntry[] = sheetEntries.map((entry: any) => ({
    id: String(entry.id || ''),
    date: normalizeDate(entry.date),
    employee: String(entry.employee || ''), // Récupération du salarié
    type: (entry.type as DayEntry['type']) || 'Travail',
    hours: entry.hours ? Number(entry.hours) : undefined,
    missions: entry.missions ? String(entry.missions) : undefined,
    synced: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }));

  // Remplacer complètement le localStorage par les données du Sheet
  saveEntries(formattedEntries);

  return { success: true, count: formattedEntries.length };
}
