# Documentation Générale - Suivi Chantier

## 1. Vue d'ensemble
**Suivi Chantier** est une application Progressive Web App (PWA) conçue pour simplifier la gestion des heures et des rapports d'activité pour les artisans et ouvriers du BTP.
Créée par un ancien du métier pour répondre à un besoin terrain réel : remplacer les feuilles d'heures papier par une solution numérique "No Bullshit", robuste et fonctionnant hors-ligne.

## 2. Fonctionnalités Actuelles

### Côté Salarié (Application Mobile)
*   **Saisie Journalière Ultra-Rapide :**
    *   Types d'entrées : Travail, Congé, Maladie.
    *   Heures : Saisie par tranches de 0.25h.
    *   Missions : Description textuelle simple.
*   **Identification Salarié :**
    *   Configuration unique du nom/prénom à l'installation.
    *   Identification automatique sur chaque entrée synchronisée.
*   **Visualisation :**
    *   Vue Calendrier avec codes couleurs.
    *   Totaux d'heures calculés automatiquement.
*   **Mode Hors-Ligne (Offline-First) :**
    *   Fonctionnement complet sans réseau pour la saisie.
    *   Stockage local sécurisé (localStorage) pour éviter toute perte de données.
    *   En cas d'échec de réseau lors de l'envoi, l'utilisateur est alerté et peut synchroniser manuellement plus tard.
*   **Génération de Rapports (PDF) :**
    *   Génération locale sur le téléphone.
    *   Format Comptable (Mensuel) et Format Patron (Hebdomadaire).

### Côté Backend (Google Sheets + GAS)
*   **Base de données :** Google Sheet (Données + Dashboard intégré).
*   **API :** Google Apps Script sécurisé par Token.
*   **Automatisation :** Scripts de maintenance et de notification.

## 3. Architecture Technique
*   **Frontend :** React 19, Vite 7, TypeScript.
*   **Stockage :** `localStorage` (Persistance Offline) + Google Sheets (Cloud).
*   **Déploiement :** Statique (Vercel/Netlify).

## 4. Roadmap Commercialisation (MVP B2B)

Objectif : Transformer l'outil personnel en solution SaaS simple pour PME du BTP (5-20 salariés).

### A. Gestion Multi-Salariés (Priorité 1)
*   **Identification :** Ajout du champ `employee` dans chaque donnée synchronisée.
*   **Centralisation :** Le patron reçoit toutes les données dans un seul onglet "Data", exploitable via des Tableaux Croisés Dynamiques (TCD).

### B. Onboarding "Zéro Friction" (QR Code)
Pour faciliter le déploiement sur les chantiers :
*   Le patron configure son compte.
*   L'application génère un **QR Code de configuration** (Contient : URL API + Token Secret).
*   L'ouvrier scanne le QR Code => L'app est configurée instantanément. Il n'a plus qu'à saisir son nom.

### C. Automatisation & Notifications
*   **Relances Automatiques :** Script GAS qui vérifie chaque vendredi à 17h qui n'a pas saisi ses heures et envoie une alerte au patron.
*   **Rapports Mensuels :** Envoi automatique du récapitulatif comptable par email (via Resend ou MailApp).

### D. Interface Admin
*   **V1 (MVP) :** Le Google Sheet *est* l'interface. Fourniture d'un Template Google Sheet avec onglets "Dashboard" pré-configurés (Heures par chantier, Absences, etc.).
*   **V2 (Web) :** Dashboard web dédié pour visualisation graphique sans toucher au tableur.

## 5. Structure des Données Cible
```typescript
interface DayEntry {
  id: string;
  date: string;        // ISO YYYY-MM-DD
  type: 'Travail' | 'Congé' | 'Maladie';
  hours?: number;
  missions?: string;
  employee: string;    // Identifiant du salarié (Nom Prénom)
  synced: boolean;
  createdAt: string;
  updatedAt: string;
}
```

## 6. Argumentaire (Storytelling)
*   **Légitimité :** Conçu par un ancien Chargé d'affaires BTP / Ébéniste.
*   **Simplicité :** Pas d'usine à gaz, pas de compte à créer, juste un lien/QR Code.
*   **Souveraineté :** Les données appartiennent au client (sur son Google Drive).

## 7. Workflows Utilisateurs (Scénarios d'usage)

Cette section détaille l'utilisation concrète de l'application pour la vente et le déploiement.

### A. Workflow Patron (Modèle "Service Géré")

1.  **Préparation par le Développeur (Toi) :**
    *   Créer un dossier dédié au client sur ton Google Drive.
    *   Créer un nouveau Google Sheet dans ce dossier.
    *   Déployer le script `Code.gs` :
        *   **Exécuter en tant que :** Moi (Le développeur).
        *   **Qui a accès :** Tout le monde (Sécurisé par le `TOKEN_SECRET`).
    *   Partager le Google Sheet en **Lecture seule** (ou édition selon besoin) avec l'adresse email du patron uniquement.

2.  **Livrables au Patron :**
    *   L'URL de l'application.
    *   Le "Pack Configuration" (URL Script + Token Secret + Token Patron) – *Futur : Le QR Code*.

3.  **Gestion Quotidienne :**
    *   Le patron ouvre son App.
    *   Comme il a renseigné un token Patron il à un bouton en plus "Gestion globale".
    *   Sur la page gestion globale il voit les heures tomber en temps réel.
    *   Sur la page export il peux exporter l'ensemble des data employé en une fois.
    *   Il à accès aux éléments employé pour pouvoir rentrer son propre temps de travail au besoin.

### B. Workflow Employé (Terrain)

1.  **Installation (Une seule fois) :**
    *   Le salarié va sur l'URL de l'application (ex: `suivi-chantier.app`).
    *   Il clique sur "Ajouter à l'écran d'accueil" (Installation PWA).

2.  **Configuration (Une seule fois - "Onboarding") :**
    *   *Futur : Le QR Code* - L'employé scannera le QR Code, attérie sur l'app avec l'url,le token Secret, les adresses mail pré-rempli
    *   *Actuellement* - Ouvrir l'app > Aller dans **Paramètres**.
    *   Remplir les champs fournis par le patron :
        *   **URL du Script :** (L'URL notée plus haut).
        *   **Token Secret :** (Le mot de passe défini).
        *   **Nom Salarié :** "Jean Dupont" (Crucial pour l'identifier).
    *   Cliquer sur "Sauvegarder". Si tout est vert, c'est bon.

3.  **Usage Quotidien (30 secondes) :**
    *   Le soir, notification de rappel (si activée).
    *   Ouvrir l'app > Cliquer sur la date du jour.
    *   Choisir "Travail" > Ajuster les heures (ex: 8h) > Écrire "Chantier M. Martin, pose placo".
    *   Cliquer sur "Enregistrer".
    *   **C'est fini.** L'icône de synchronisation tourne et passe au vert. Les données sont chez le patron.

4.  **Cas "Pas de réseau" :**
    *   Le salarié saisit ses heures normalement.
    *   Si pas de réseau, une petite notification (vous n'avez pas de réseau, veuillez réessayer plus tard)