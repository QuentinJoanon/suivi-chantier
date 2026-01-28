/**
 * Script Google Apps Script pour l'application Suivi Chantier
 *
 * INSTALLATION:
 * 1. Créer un nouveau fichier Google Sheets
 * 2. Aller dans Extensions > Apps Script
 * 3. Copier-coller ce code
 * 4. Configurer le TOKEN_SECRET et TOKEN_PATRON ci-dessous
 * 5. Déployer en tant qu'application web (Déployer > Nouvelle déploiement)
 *    - Exécuter en tant que: Moi
 *    - Qui a accès: Tout le monde
 */

// ============================================
// CONFIGURATION - À MODIFIER
// ============================================

const TOKEN_SECRET = 'VOTRE_TOKEN_SECRET_ICI'; // Token pour les employés (Saisie)
const TOKEN_PATRON = 'VOTRE_TOKEN_PATRON_ICI'; // Token pour le patron (Vue Globale)
const SHEET_NAME = 'Donnees'; // Nom de l'onglet avec les données

// ============================================
// FONCTIONS PRINCIPALES
// ============================================

/**
 * Traite les requêtes POST (ajout/modification d'entrées)
 */
function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    
    // Vérification du token
    if (data.token !== TOKEN_SECRET && data.token !== TOKEN_PATRON) {
      return createResponse({ error: 'Token invalide' }, 401);
    }

    const action = data.action;

    switch (action) {
      case 'addEntry':
        return addEntry(data.data);
      case 'updateEntry':
        return updateEntry(data.data);
      case 'deleteEntry':
        return deleteEntry(data.data);
      default:
        return createResponse({ error: 'Action inconnue' }, 400);
    }
  } catch (error) {
    return createResponse({ error: error.message }, 500);
  }
}

/**
 * Traite les requêtes GET (récupération des données)
 */
function doGet(e) {
  try {
    const token = e.parameter.token;
    const action = e.parameter.action;

    // 1. Actions réservées au PATRON
    if (action === 'getAllEntries') {
      if (token !== TOKEN_PATRON) {
        return createResponse({ error: 'Accès refusé. Token Patron requis.' }, 403);
      }
      return getAllEntries(e.parameter.month);
    }

    // 2. Actions accessibles aux EMPLOYÉS (et patron)
    if (token !== TOKEN_SECRET && token !== TOKEN_PATRON) {
      return createResponse({ error: 'Token invalide' }, 401);
    }

    switch (action) {
      case 'getEntries':
        const month = e.parameter.month;
        const employeeName = e.parameter.employeeName;
        return getEntries(month, employeeName);
      case 'getStats':
        return getStats();
      default:
        return createResponse({ error: 'Action inconnue' }, 400);
    }
  } catch (error) {
    return createResponse({ error: error.message }, 500);
  }
}

// ============================================
// FONCTIONS CRUD
// ============================================

function addEntry(data) {
  const sheet = getDataSheet();
  const existingRow = findRowById(sheet, data.id);

  const date = new Date(data.date);
  const weekNum = getWeekNumber(date);
  const monthStr = Utilities.formatDate(date, 'Europe/Paris', 'MM-yyyy');

  const rowData = [
    data.id || Utilities.getUuid(),
    data.date,
    data.employee || 'Inconnu',
    data.type,
    data.hours || '',
    data.missions || '',
    weekNum,
    monthStr,
    false
  ];

  if (existingRow) {
    const range = sheet.getRange(existingRow, 1, 1, rowData.length);
    range.setValues([rowData]);
  } else {
    sheet.appendRow(rowData);
  }

  sortSheetByDate(sheet);
  return createResponse({ success: true, id: rowData[0] });
}

function updateEntry(data) {
  return addEntry(data);
}

function deleteEntry(data) {
  const sheet = getDataSheet();
  const row = findRowById(sheet, data.id);
  if (row) {
    sheet.deleteRow(row);
    return createResponse({ success: true });
  }
  return createResponse({ error: 'Entrée non trouvée' }, 404);
}

/**
 * Récupère TOUTES les entrées (Mode Patron)
 */
function getAllEntries(month) {
  const sheet = getDataSheet();
  const data = sheet.getDataRange().getValues();

  if (data.length <= 1) {
    return createResponse({ entries: [] });
  }

  const entries = [];
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    if (month && row[7] !== month) continue;

    entries.push({
      id: row[0],
      date: row[1],
      employee: row[2],
      type: row[3],
      hours: row[4],
      missions: row[5],
      weekNumber: row[6],
      month: row[7],
      pdfGenerated: row[8]
    });
  }
  return createResponse({ entries: entries });
}

/**
 * Récupère les entrées (Mode Standard filtré)
 */
function getEntries(month, employeeName) {
  const sheet = getDataSheet();
  const data = sheet.getDataRange().getValues();

  if (data.length <= 1) {
    return createResponse({ entries: [] });
  }

  const entries = [];
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    if (month && row[7] !== month) continue;

    if (employeeName) {
      const rowName = String(row[2]).trim().toLowerCase();
      const searchName = String(employeeName).trim().toLowerCase();
      if (rowName !== searchName) continue;
    }

    entries.push({
      id: row[0],
      date: row[1],
      employee: row[2],
      type: row[3],
      hours: row[4],
      missions: row[5],
      weekNumber: row[6],
      month: row[7],
      pdfGenerated: row[8]
    });
  }
  return createResponse({ entries: entries });
}

function getStats() {
  const sheet = getDataSheet();
  const data = sheet.getDataRange().getValues();
  let totalHours = 0;
  for (let i = 1; i < data.length; i++) {
    if (data[i][3] === 'Travail') {
      totalHours += parseFloat(data[i][4]) || 0;
    }
  }
  return createResponse({ totalHours: totalHours });
}

// ============================================
// UTILITAIRES
// ============================================

function getDataSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    const headers = ['ID', 'Date', 'Employe', 'Type', 'Heures', 'Missions', 'Semaine', 'Mois', 'PDF_Genere'];
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function findRowById(sheet, id) {
  if (!id) return null;
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(id)) return i + 1;
  }
  return null;
}

function sortSheetByDate(sheet) {
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, sheet.getLastColumn()).sort({ column: 2, ascending: true });
  }
}

function getWeekNumber(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}

function createResponse(data, statusCode) {
  const output = ContentService.createTextOutput(JSON.stringify(data));
  output.setMimeType(ContentService.MimeType.JSON);
  return output;
}

function setup() {
  getDataSheet();
}