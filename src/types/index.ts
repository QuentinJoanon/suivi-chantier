// Types pour l'application Suivi Chantier

export type EntryType = 'Travail' | 'Congé' | 'Maladie';

// Une entrée individuelle (une activité dans la journée)
export interface DayEntry {
  id: string;
  date: string; // Format ISO YYYY-MM-DD
  type: EntryType;
  hours?: number; // Durée en heures (par tranches de 0.25 = 15 min)
  missions?: string;
  synced: boolean; // Si envoyé à Google Sheets
  createdAt: string;
  updatedAt: string;
}

// Toutes les entrées d'une journée
export interface DayData {
  date: string; // Format ISO YYYY-MM-DD
  entries: DayEntry[];
}

export interface PatronContact {
  id: string;
  name: string;
  email: string;
}

export interface AppConfig {
  pin?: string;
  googleScriptUrl?: string;
  secretToken?: string;
  comptableEmail?: string;
  patronEmail?: string; // Déprécié - utiliser patronContacts
  patronContacts: PatronContact[];
  notificationsEnabled: boolean;
  reminderTime: string; // Format HH:MM
  // Infos pour les PDFs
  entreprise?: string;
  nomSalarie?: string;
}

export interface MonthSummary {
  month: string; // Format MM-YYYY
  totalWorkDays: number;
  totalHours: number;
  congeDays: number;
  maladieDays: number;
  missingDays: number;
}
