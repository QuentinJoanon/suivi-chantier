import type { DayEntry, AppConfig } from '../types';

const ENTRIES_KEY = 'suivi_chantier_entries';
const CONFIG_KEY = 'suivi_chantier_config';
const PENDING_SYNC_KEY = 'suivi_chantier_pending_sync';

// Toutes les entrées (plusieurs possibles par jour)
export function getEntries(): DayEntry[] {
  const data = localStorage.getItem(ENTRIES_KEY);
  return data ? JSON.parse(data) : [];
}

export function saveEntries(entries: DayEntry[]): void {
  localStorage.setItem(ENTRIES_KEY, JSON.stringify(entries));
}

// Récupérer toutes les entrées d'une date
export function getEntriesByDate(date: string): DayEntry[] {
  const entries = getEntries();
  return entries.filter(e => e.date === date);
}

// Récupérer une entrée par son ID
export function getEntryById(id: string): DayEntry | undefined {
  const entries = getEntries();
  return entries.find(e => e.id === id);
}

// Sauvegarder une entrée (ajoute ou met à jour par ID)
export function saveEntry(entry: DayEntry): void {
  const entries = getEntries();
  const existingIndex = entries.findIndex(e => e.id === entry.id);

  if (existingIndex >= 0) {
    entries[existingIndex] = { ...entry, updatedAt: new Date().toISOString() };
  } else {
    entries.push(entry);
  }

  saveEntries(entries);
}

// Supprimer une entrée par ID
export function deleteEntry(id: string): void {
  const entries = getEntries();
  const filtered = entries.filter(e => e.id !== id);
  saveEntries(filtered);
}

// Supprimer toutes les entrées d'une date
export function deleteEntriesByDate(date: string): void {
  const entries = getEntries();
  const filtered = entries.filter(e => e.date !== date);
  saveEntries(filtered);
}

export function getEntriesForMonth(year: number, month: number): DayEntry[] {
  const entries = getEntries();
  return entries.filter(e => {
    const entryDate = new Date(e.date);
    return entryDate.getFullYear() === year && entryDate.getMonth() === month;
  });
}

// Configuration
export function getConfig(): AppConfig {
  const data = localStorage.getItem(CONFIG_KEY);
  const config = data ? JSON.parse(data) : {
    notificationsEnabled: true,
    reminderTime: '18:00',
    patronContacts: []
  };

  // Migration: convertir l'ancien patronEmail en patronContacts
  if (!config.patronContacts) {
    config.patronContacts = [];
    if (config.patronEmail) {
      config.patronContacts.push({
        id: crypto.randomUUID(),
        name: 'Patron',
        email: config.patronEmail
      });
    }
  }

  return config;
}

export function saveConfig(config: AppConfig): void {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
}

// File d'attente de synchronisation (pour mode hors-ligne)
export function getPendingSync(): DayEntry[] {
  const data = localStorage.getItem(PENDING_SYNC_KEY);
  return data ? JSON.parse(data) : [];
}

export function addToPendingSync(entry: DayEntry): void {
  const pending = getPendingSync();
  const existingIndex = pending.findIndex(e => e.id === entry.id);

  if (existingIndex >= 0) {
    pending[existingIndex] = entry;
  } else {
    pending.push(entry);
  }

  localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(pending));
}

export function clearPendingSync(): void {
  localStorage.removeItem(PENDING_SYNC_KEY);
}

export function removeFromPendingSync(id: string): void {
  const pending = getPendingSync();
  const filtered = pending.filter(e => e.id !== id);
  localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(filtered));
}
