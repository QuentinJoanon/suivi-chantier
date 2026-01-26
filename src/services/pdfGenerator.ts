import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { DayEntry, AppConfig } from '../types';
import { getDaysInMonth, getMonthName, getWeekNumber, formatDateISO } from '../utils/date';
import { getConfig } from './storage';

// Structure pour résumer un jour
interface DaySummary {
  entries: DayEntry[];
  totalHours: number;
  allMissions: string[];
  hasWork: boolean;
  hasConge: boolean;
  hasMaladie: boolean;
}

// Fonction pour grouper les entrées par date
function groupEntriesByDate(entries: DayEntry[]): Map<string, DaySummary> {
  const map = new Map<string, DaySummary>();

  entries.forEach(entry => {
    const existing = map.get(entry.date) || {
      entries: [],
      totalHours: 0,
      allMissions: [],
      hasWork: false,
      hasConge: false,
      hasMaladie: false,
    };

    existing.entries.push(entry);
    if (entry.type === 'Travail') {
      if (entry.hours) existing.totalHours += entry.hours;
      if (entry.missions) existing.allMissions.push(entry.missions);
      existing.hasWork = true;
    }
    if (entry.type === 'Congé') existing.hasConge = true;
    if (entry.type === 'Maladie') existing.hasMaladie = true;

    map.set(entry.date, existing);
  });

  return map;
}

// Formater les heures avec les minutes
function formatHours(hours: number): string {
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  if (m === 0) return `${h}h00`;
  return `${h}h${m.toString().padStart(2, '0')}`;
}

// Obtenir la lettre du jour (L, M, M, J, V, S, D)
function getDayLetter(date: Date): string {
  const days = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
  return days[date.getDay()];
}

// Couleur verte pour les en-têtes
const GREEN_COLOR: [number, number, number] = [34, 197, 94];

// Couleurs pour les jours spéciaux
const SATURDAY_COLOR: [number, number, number] = [240, 240, 240]; // Gris clair
const SUNDAY_COLOR: [number, number, number] = [210, 210, 210];   // Gris plus foncé
const HOLIDAY_COLOR: [number, number, number] = [255, 237, 213];  // Orange clair

/**
 * Liste des jours fériés français (fixes + calculés pour Pâques)
 */
function getHolidays(year: number): Set<string> {
  const holidays = new Set<string>();

  // Jours fériés fixes
  holidays.add(`${year}-01-01`); // Jour de l'an
  holidays.add(`${year}-05-01`); // Fête du travail
  holidays.add(`${year}-05-08`); // Victoire 1945
  holidays.add(`${year}-07-14`); // Fête nationale
  holidays.add(`${year}-08-15`); // Assomption
  holidays.add(`${year}-11-01`); // Toussaint
  holidays.add(`${year}-11-11`); // Armistice
  holidays.add(`${year}-12-25`); // Noël

  // Calcul de Pâques (algorithme de Meeus/Jones/Butcher)
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;

  const easter = new Date(year, month - 1, day);

  // Lundi de Pâques (Pâques + 1 jour)
  const easterMonday = new Date(easter);
  easterMonday.setDate(easter.getDate() + 1);
  holidays.add(formatDateISO(easterMonday));

  // Ascension (Pâques + 39 jours)
  const ascension = new Date(easter);
  ascension.setDate(easter.getDate() + 39);
  holidays.add(formatDateISO(ascension));

  // Lundi de Pentecôte (Pâques + 50 jours)
  const pentecost = new Date(easter);
  pentecost.setDate(easter.getDate() + 50);
  holidays.add(formatDateISO(pentecost));

  return holidays;
}

/**
 * Génère le PDF pour la comptable (format liste verticale jour par jour)
 * Similaire au "RELEVE D'ACTIVITE COMPTABLE"
 */
export async function generateComptablePDF(
  entries: DayEntry[],
  year: number,
  month: number
): Promise<void> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const config: AppConfig = getConfig();
  const monthName = getMonthName(month);
  const entriesByDate = groupEntriesByDate(entries);
  const daysInMonth = getDaysInMonth(year, month);
  const holidays = getHolidays(year);

  // En-tête compact pour tenir sur une page
  let yPos = 10;

  // Titre centré
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Relevé d\'activité Comptable', 105, yPos, { align: 'center' });
  yPos += 7;

  // Ligne 1 : Entreprise et Mois
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text('Entreprise:', 14, yPos);
  doc.setFont('helvetica', 'normal');
  doc.text(config.entreprise || '________', 34, yPos);

  doc.setFont('helvetica', 'bold');
  doc.text('Mois:', 140, yPos);
  doc.setFont('helvetica', 'normal');
  doc.text(`${monthName.charAt(0).toUpperCase() + monthName.slice(1)} ${year}`, 152, yPos);
  yPos += 5;

  // Ligne 2 : Salarié
  doc.setFont('helvetica', 'bold');
  doc.text('Salarié:', 14, yPos);
  doc.setFont('helvetica', 'normal');
  doc.text(config.nomSalarie || '________', 34, yPos);
  yPos += 5;

  // Préparer les données du tableau
  const tableData: (string | { content: string; styles?: object })[][] = [];

  daysInMonth.forEach(date => {
    const dateStr = formatDateISO(date);
    const summary = entriesByDate.get(dateStr);
    const weekNum = getWeekNumber(date);
    const dayLetter = getDayLetter(date);
    const dayOfWeek = date.getDay();
    const isSaturday = dayOfWeek === 6;
    const isSunday = dayOfWeek === 0;
    const isHoliday = holidays.has(dateStr);
    const dateFormatted = `${date.getDate().toString().padStart(2, '0')}/${(month + 1).toString().padStart(2, '0')}/${year}`;

    let heuresReelles = '';
    let observation = '';

    if (summary) {
      if (summary.hasWork && summary.totalHours > 0) {
        heuresReelles = formatHours(summary.totalHours);
      }
      if (summary.hasConge) {
        observation = 'CP';
      } else if (summary.hasMaladie) {
        observation = 'Maladie';
      }
    }

    // Ajouter "Férié" dans observation si c'est un jour férié
    if (isHoliday && !observation) {
      observation = 'Férié';
    }

    // Déterminer la couleur de fond selon le type de jour
    // Priorité: Férié > Dimanche > Samedi
    let rowStyle: { fillColor?: [number, number, number] } = {};
    if (isHoliday) {
      rowStyle = { fillColor: HOLIDAY_COLOR };
    } else if (isSunday) {
      rowStyle = { fillColor: SUNDAY_COLOR };
    } else if (isSaturday) {
      rowStyle = { fillColor: SATURDAY_COLOR };
    }

    tableData.push([
      { content: weekNum.toString(), styles: rowStyle },
      { content: dayLetter, styles: rowStyle },
      { content: dateFormatted, styles: rowStyle },
      { content: '', styles: rowStyle }, // Prévisionnel (vide)
      { content: heuresReelles, styles: rowStyle },
      { content: observation, styles: rowStyle }
    ]);
  });

  // Générer le tableau - optimisé pour tenir sur une page A4
  // A4 = 297mm hauteur, marges ~10mm = ~277mm dispo
  // En-tête ~24mm, reste ~253mm pour le tableau
  // 31 jours max + 1 header = 32 lignes -> ~7.9mm par ligne
  autoTable(doc, {
    startY: yPos,
    head: [['Sem.', 'J', 'Date', 'Prévu', 'Réel', 'Observation']],
    body: tableData,
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 1.5,
      valign: 'middle',
      halign: 'center',
      lineWidth: 0.1
    },
    headStyles: {
      fillColor: GREEN_COLOR,
      textColor: 255,
      fontStyle: 'bold',
      halign: 'center',
      cellPadding: 2
    },
    columnStyles: {
      0: { cellWidth: 14 },  // Semaine
      1: { cellWidth: 8 },   // Jour
      2: { cellWidth: 22 },  // Date
      3: { cellWidth: 20 },  // Prévisionnel
      4: { cellWidth: 18 },  // Réel
      5: { cellWidth: 30 }   // Observation
    },
    margin: { left: 14, right: 14 }
  });

  // Téléchargement - nom avec salarié
  const salarieName = (config.nomSalarie || 'inconnu').replace(/\s+/g, '_').toUpperCase();
  const fileName = `releve_comptable_${monthName}_${year}_${salarieName}.pdf`;
  doc.save(fileName);
}

/**
 * Génère le PDF pour le patron (format tableau semaines/missions)
 * Similaire au "Relevé d'activité Activité"
 */
export async function generatePatronPDF(
  entries: DayEntry[],
  year: number,
  month: number
): Promise<void> {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4'
  });

  const config: AppConfig = getConfig();
  const monthName = getMonthName(month);
  const entriesByDate = groupEntriesByDate(entries);
  const daysInMonth = getDaysInMonth(year, month);

  // Collecter les semaines du mois
  const weeksInMonth = new Set<number>();
  daysInMonth.forEach(date => {
    weeksInMonth.add(getWeekNumber(date));
  });
  const weeks = Array.from(weeksInMonth).sort((a, b) => a - b);

  // En-tête avec infos entreprise/salarié
  let yPos = 15;

  // Titre centré
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('Relevé d\'activité', 148.5, yPos, { align: 'center' });
  yPos += 12;

  // Infos entreprise et salarié
  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');

  // Ligne Entreprise
  doc.setFont('helvetica', 'bold');
  doc.text('Entreprise', 14, yPos);
  doc.setFont('helvetica', 'normal');
  doc.text(config.entreprise || '_______________', 50, yPos);
  yPos += 7;

  // Ligne Nom du salarié
  doc.setFont('helvetica', 'bold');
  doc.text('Nom du salarié', 14, yPos);
  doc.setFont('helvetica', 'normal');
  doc.text(config.nomSalarie || '_______________', 50, yPos);
  yPos += 7;

  // Ligne Mois
  doc.setFont('helvetica', 'bold');
  doc.text('Mois', 14, yPos);
  doc.setFont('helvetica', 'normal');
  doc.text(`${monthName.charAt(0).toUpperCase() + monthName.slice(1)} ${year}`, 50, yPos);
  yPos += 10;

  // Organiser les données par semaine et jour
  // Map<weekNum, Map<dayOfWeek (1-5), DaySummary>>
  const weeklyData = new Map<number, Map<number, DaySummary>>();

  daysInMonth.forEach(date => {
    const dateStr = formatDateISO(date);
    const summary = entriesByDate.get(dateStr);
    const weekNum = getWeekNumber(date);
    const dayOfWeek = date.getDay(); // 0=dim, 1=lun, ..., 6=sam

    // On ne garde que lun-ven (1-5)
    if (dayOfWeek >= 1 && dayOfWeek <= 5) {
      if (!weeklyData.has(weekNum)) {
        weeklyData.set(weekNum, new Map());
      }
      if (summary) {
        weeklyData.get(weekNum)!.set(dayOfWeek, summary);
      }
    }
  });

  // Préparer les données du tableau
  const dayNames = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi'];
  const dayNumbers = [1, 2, 3, 4, 5];
  const tableData: string[][] = [];

  dayNumbers.forEach((dayNum, idx) => {
    const row: string[] = [dayNames[idx]];

    weeks.forEach(weekNum => {
      const weekData = weeklyData.get(weekNum);
      const summary = weekData?.get(dayNum);

      if (summary) {
        if (summary.hasConge) {
          row.push('CP');
        } else if (summary.hasMaladie) {
          row.push('Maladie');
        } else if (summary.hasWork) {
          // Format: "mission (Xhxx)"
          const missions = summary.allMissions.join(', ');
          const hours = formatHours(summary.totalHours);
          if (missions) {
            const missionText = missions.length > 30 ? missions.substring(0, 30) + '...' : missions;
            row.push(`${missionText} (${hours})`);
          } else {
            row.push(hours);
          }
        } else {
          row.push('');
        }
      } else {
        row.push('');
      }
    });

    tableData.push(row);
  });

  // Générer le tableau
  autoTable(doc, {
    startY: yPos,
    head: [['Semaine', ...weeks.map(w => w.toString())]],
    body: tableData,
    theme: 'grid',
    styles: {
      fontSize: 9,
      cellPadding: 4,
      valign: 'middle',
      minCellHeight: 12
    },
    headStyles: {
      fillColor: GREEN_COLOR,
      textColor: 255,
      fontStyle: 'bold',
      halign: 'center'
    },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 25, halign: 'left' }
    },
    didParseCell: (data) => {
      if (data.column.index > 0) {
        data.cell.styles.halign = 'left';
      }
    }
  });

  // Téléchargement - nom avec salarié
  const salarieName = (config.nomSalarie || 'inconnu').replace(/\s+/g, '_').toUpperCase();
  const fileName = `releve_activite_${monthName}_${year}_${salarieName}.pdf`;
  doc.save(fileName);
}
