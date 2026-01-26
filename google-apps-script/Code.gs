/**
 * Script Google Apps Script pour l'application Suivi Chantier
 *
 * INSTALLATION:
 * 1. Créer un nouveau fichier Google Sheets
 * 2. Aller dans Extensions > Apps Script
 * 3. Copier-coller ce code
 * 4. Configurer le TOKEN_SECRET ci-dessous
 * 5. Déployer en tant qu'application web (Déployer > Nouvelle déploiement)
 *    - Exécuter en tant que: Moi
 *    - Qui a accès: Tout le monde
 * 6. Copier l'URL du déploiement dans l'application
 */

// ============================================
// CONFIGURATION - À MODIFIER
// ============================================

const TOKEN_SECRET = 'VOTRE_TOKEN_SECRET_ICI'; // Remplacer par un token secret unique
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
    Logger.log('doPost reçu - Action: ' + data.action + ', Data: ' + JSON.stringify(data.data));

    // Vérification du token
    if (data.token !== TOKEN_SECRET) {
      Logger.log('Token invalide');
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

    // Vérification du token
    if (token !== TOKEN_SECRET) {
      return createResponse({ error: 'Token invalide' }, 401);
    }

    switch (action) {
      case 'getEntries':
        const month = e.parameter.month; // Format: MM-YYYY (optionnel)
        return getEntries(month);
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

/**
 * Ajoute ou met à jour une entrée (par ID)
 */
function addEntry(data) {
  const sheet = getDataSheet();
  const existingRow = findRowById(sheet, data.id);

  // Calcul automatique de la semaine et du mois
  const date = new Date(data.date);
  const weekNum = getWeekNumber(date);
  const monthStr = Utilities.formatDate(date, 'Europe/Paris', 'MM-yyyy');

  const rowData = [
    data.id || Utilities.getUuid(),
    data.date,
    data.type,
    data.hours || '',
    data.missions || '',
    data.linkedDate || '',
    weekNum,
    monthStr,
    false // PDF non généré
  ];

  if (existingRow) {
    // Mise à jour
    const range = sheet.getRange(existingRow, 1, 1, rowData.length);
    range.setValues([rowData]);
  } else {
    // Nouvelle entrée
    sheet.appendRow(rowData);
  }

  // Tri par date
  sortSheetByDate(sheet);

  return createResponse({ success: true, id: rowData[0] });
}

/**
 * Met à jour une entrée existante
 */
function updateEntry(data) {
  return addEntry(data); // Même logique
}

/**
 * Supprime une entrée par ID
 */
function deleteEntry(data) {
  const sheet = getDataSheet();
  Logger.log('deleteEntry - Recherche ID: ' + data.id);
  const row = findRowById(sheet, data.id);
  Logger.log('deleteEntry - Ligne trouvée: ' + row);

  if (row) {
    sheet.deleteRow(row);
    Logger.log('deleteEntry - Ligne supprimée');
    return createResponse({ success: true });
  }

  Logger.log('deleteEntry - Entrée non trouvée');
  return createResponse({ error: 'Entrée non trouvée' }, 404);
}

/**
 * Récupère les entrées (optionnellement filtrées par mois)
 */
function getEntries(month) {
  const sheet = getDataSheet();
  const data = sheet.getDataRange().getValues();

  if (data.length <= 1) {
    return createResponse({ entries: [] });
  }

  const entries = [];

  for (let i = 1; i < data.length; i++) {
    const row = data[i];

    // Filtrer par mois si spécifié
    if (month && row[7] !== month) {
      continue;
    }

    entries.push({
      id: row[0],
      date: row[1],
      type: row[2],
      hours: row[3],
      missions: row[4],
      linkedDate: row[5],
      weekNumber: row[6],
      month: row[7],
      pdfGenerated: row[8]
    });
  }

  return createResponse({ entries: entries });
}

/**
 * Récupère les statistiques
 */
function getStats() {
  const sheet = getDataSheet();
  const data = sheet.getDataRange().getValues();

  let totalHours = 0;
  let workDays = 0;
  let congeDays = 0;
  let maladieDays = 0;

  for (let i = 1; i < data.length; i++) {
    const type = data[i][2];
    const hours = data[i][3];

    switch (type) {
      case 'Travail':
        workDays++;
        totalHours += parseFloat(hours) || 0;
        break;
      case 'Congé':
        congeDays++;
        break;
      case 'Maladie':
        maladieDays++;
        break;
    }
  }

  return createResponse({
    totalHours: totalHours,
    workDays: workDays,
    congeDays: congeDays,
    maladieDays: maladieDays
  });
}

// ============================================
// FONCTIONS UTILITAIRES
// ============================================

/**
 * Retourne la feuille de données, la crée si nécessaire
 */
function getDataSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);

  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    // Ajouter les en-têtes
    const headers = ['ID', 'Date', 'Type', 'Heures', 'Missions', 'Lien_Rattrapage', 'Semaine', 'Mois', 'PDF_Genere'];
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }

  return sheet;
}

/**
 * Trouve la ligne correspondant à un ID
 */
function findRowById(sheet, id) {
  if (!id) return null;

  const data = sheet.getDataRange().getValues();
  Logger.log('findRowById - Recherche: ' + id + ', Nombre de lignes: ' + data.length);

  // Commencer à 1 pour sauter les en-têtes
  for (let i = 1; i < data.length; i++) {
    Logger.log('findRowById - Ligne ' + i + ', ID: ' + data[i][0]);
    if (String(data[i][0]) === String(id)) {
      Logger.log('findRowById - Trouvé à la ligne ' + (i + 1));
      return i + 1; // Les lignes commencent à 1
    }
  }

  return null;
}

/**
 * Trie la feuille par date
 */
function sortSheetByDate(sheet) {
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, sheet.getLastColumn()).sort({ column: 2, ascending: true });
  }
}

/**
 * Calcule le numéro de semaine ISO
 */
function getWeekNumber(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}

/**
 * Crée une réponse JSON
 */
function createResponse(data, statusCode) {
  const output = ContentService.createTextOutput(JSON.stringify(data));
  output.setMimeType(ContentService.MimeType.JSON);
  return output;
}

// ============================================
// DÉCLENCHEURS AUTOMATIQUES (OPTIONNEL)
// ============================================

/**
 * Fonction à exécuter quotidiennement pour envoyer des rappels
 * Configurer via Déclencheurs > Ajouter un déclencheur
 */
function sendDailyReminder() {
  const sheet = getDataSheet();
  const today = Utilities.formatDate(new Date(), 'Europe/Paris', 'yyyy-MM-dd');
  const row = findRowByDate(sheet, today);

  if (!row) {
    // Aucune entrée pour aujourd'hui
    // Vous pouvez configurer l'envoi d'un email ici
    // MailApp.sendEmail('email@example.com', 'Rappel Suivi Chantier', 'N\'oubliez pas de saisir votre journée !');
    Logger.log('Rappel: Aucune entrée pour ' + today);
  }
}

/**
 * Fonction à exécuter en fin de mois pour rappeler l'export
 */
function sendMonthlyReminder() {
  const today = new Date();
  const lastDayOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();

  if (today.getDate() >= lastDayOfMonth - 2) {
    // Nous sommes dans les 2 derniers jours du mois
    // MailApp.sendEmail('email@example.com', 'Rappel Export', 'N\'oubliez pas d\'exporter et d\'envoyer vos fiches !');
    Logger.log('Rappel: Fin de mois, pensez à exporter');
  }
}

// ============================================
// INITIALISATION
// ============================================

/**
 * Initialise le spreadsheet avec la structure nécessaire
 */
function setup() {
  getDataSheet();
  Logger.log('Setup terminé ! La feuille "' + SHEET_NAME + '" est prête.');
  Logger.log('N\'oubliez pas de:');
  Logger.log('1. Modifier TOKEN_SECRET avec votre propre token');
  Logger.log('2. Déployer en tant qu\'application web');
}
