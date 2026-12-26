-- =============================================================================
-- Base : collecte des dépôts sauvages (Abidjan)
-- SGBD : MySQL 8 / MariaDB 10.5+
-- Encodage : utf8mb4
-- Conforme au MLD (10 tables) + corrections : types, noms, CHECK, FK
-- =============================================================================

DROP DATABASE IF EXISTS base_dechets;
CREATE DATABASE base_dechets
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE base_dechets;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS notification;
DROP TABLE IF EXISTS historique;
DROP TABLE IF EXISTS photo;
DROP TABLE IF EXISTS intervention;
DROP TABLE IF EXISTS collecte;
DROP TABLE IF EXISTS signalement;
DROP TABLE IF EXISTS site_decharge;
DROP TABLE IF EXISTS type_dechet;
DROP TABLE IF EXISTS commune;
DROP TABLE IF EXISTS `user`;

SET FOREIGN_KEY_CHECKS = 1;

-- -----------------------------------------------------------------------------
-- Référentiels
-- -----------------------------------------------------------------------------

CREATE TABLE commune (
  id_commune   INT          NOT NULL AUTO_INCREMENT,
  nom_commune  VARCHAR(255) NOT NULL,
  PRIMARY KEY (id_commune),
  UNIQUE KEY uq_commune_nom (nom_commune)
) ENGINE=InnoDB;

CREATE TABLE type_dechet (
  id_dechet    INT          NOT NULL AUTO_INCREMENT,
  libelle      VARCHAR(255) NOT NULL,
  description  VARCHAR(255) NULL,
  PRIMARY KEY (id_dechet),
  UNIQUE KEY uq_type_dechet_libelle (libelle)
) ENGINE=InnoDB;

CREATE TABLE site_decharge (
  id_site_decharge INT           NOT NULL AUTO_INCREMENT,
  nom_site         VARCHAR(255)  NOT NULL,
  etat             VARCHAR(255)  NOT NULL DEFAULT 'ouvert',
  adresse          VARCHAR(255)  NULL,
  capacite         INT           NOT NULL,
  latitude         DECIMAL(10,7) NOT NULL,
  longitude        DECIMAL(10,7) NOT NULL,
  PRIMARY KEY (id_site_decharge),
  CONSTRAINT chk_site_capacite CHECK (capacite > 0)
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- Utilisateurs (habitant | agent | admin)
-- matricule et disponibilite : NULL pour un habitant
-- mot_de_passe : stocker un hash, jamais le mot de passe en clair
-- -----------------------------------------------------------------------------

CREATE TABLE `user` (
  id_user           INT           NOT NULL AUTO_INCREMENT,
  matricule         VARCHAR(255)  NULL,
  nom               VARCHAR(255)  NOT NULL,
  prenom            VARCHAR(255)  NOT NULL,
  disponibilite     TINYINT(1)    NULL,
  email             VARCHAR(255)  NOT NULL,
  telephone         VARCHAR(255)  NULL,
  role              VARCHAR(255)  NOT NULL,
  date_inscription  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  mot_de_passe      VARCHAR(255)  NOT NULL,
  PRIMARY KEY (id_user),
  UNIQUE KEY uq_user_email (email),
  UNIQUE KEY uq_user_matricule (matricule),
  CONSTRAINT chk_user_role CHECK (role IN ('habitant', 'agent', 'admin'))
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- Signalement (cœur métier)
-- statut maître de la carte : ouvert | assigne | ramasse | refuse
-- delai_enlevement_jours : KPI (présent dans le CSV) ; en prod, le calculer
--   à partir de date_cloture - date_signalement
-- -----------------------------------------------------------------------------

CREATE TABLE signalement (
  id_signalement         INT            NOT NULL AUTO_INCREMENT,
  description            VARCHAR(255)   NULL,
  statut                 VARCHAR(255)   NOT NULL DEFAULT 'ouvert',
  date_signalement       DATETIME       NOT NULL,
  latitude               DECIMAL(10,7)  NOT NULL,
  longitude              DECIMAL(10,7)  NOT NULL,
  adresse                VARCHAR(255)   NULL,
  volume_estime_m3       DECIMAL(8,2)   NOT NULL,
  delai_enlevement_jours DECIMAL(6,1)   NULL,
  id_commune             INT            NOT NULL,
  id_dechet              INT            NOT NULL,
  id_user                INT            NULL,
  PRIMARY KEY (id_signalement),
  KEY idx_signalement_statut (statut),
  KEY idx_signalement_commune (id_commune),
  KEY idx_signalement_gps (latitude, longitude),
  KEY idx_signalement_date (date_signalement),
  CONSTRAINT fk_signalement_commune
    FOREIGN KEY (id_commune) REFERENCES commune (id_commune),
  CONSTRAINT fk_signalement_type
    FOREIGN KEY (id_dechet) REFERENCES type_dechet (id_dechet),
  CONSTRAINT fk_signalement_user
    FOREIGN KEY (id_user) REFERENCES `user` (id_user),
  CONSTRAINT chk_signalement_statut
    CHECK (statut IN ('ouvert', 'assigne', 'ramasse', 'refuse')),
  CONSTRAINT chk_signalement_volume
    CHECK (volume_estime_m3 >= 0)
) ENGINE=InnoDB;

CREATE TABLE photo (
  id_photo        INT           NOT NULL AUTO_INCREMENT,
  nom_fichier     VARCHAR(255)  NOT NULL,
  taille          INT           NOT NULL COMMENT 'octets',
  date_ajout      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  id_signalement  INT           NOT NULL,
  PRIMARY KEY (id_photo),
  KEY idx_photo_signalement (id_signalement),
  CONSTRAINT fk_photo_signalement
    FOREIGN KEY (id_signalement) REFERENCES signalement (id_signalement)
    ON DELETE CASCADE,
  CONSTRAINT chk_photo_taille CHECK (taille >= 0)
) ENGINE=InnoDB;

CREATE TABLE historique (
  id_historique    INT           NOT NULL AUTO_INCREMENT,
  description      VARCHAR(255)  NULL,
  date_changement  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ancien_statut    VARCHAR(255)  NULL,
  nouveau_statut   VARCHAR(255)  NOT NULL,
  id_user          INT           NULL,
  id_signalement   INT           NOT NULL,
  PRIMARY KEY (id_historique),
  KEY idx_hist_signalement (id_signalement),
  CONSTRAINT fk_hist_user
    FOREIGN KEY (id_user) REFERENCES `user` (id_user),
  CONSTRAINT fk_hist_signalement
    FOREIGN KEY (id_signalement) REFERENCES signalement (id_signalement)
    ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE notification (
  id_notification  INT           NOT NULL AUTO_INCREMENT,
  message          VARCHAR(255)  NOT NULL,
  date_envoi       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  id_user          INT           NOT NULL,
  PRIMARY KEY (id_notification),
  KEY idx_notif_user (id_user),
  CONSTRAINT fk_notif_user
    FOREIGN KEY (id_user) REFERENCES `user` (id_user)
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- Tournée (collecte) et arrêts (intervention)
-- id_collecte nullable : le dépôt n'est pas encore dans une tournée
-- id_user sur intervention : optionnel (l'agent de la tournée suffit)
-- date_collecte : correction du champ MLD "date_"
-- -----------------------------------------------------------------------------

CREATE TABLE collecte (
  id_collecte        INT            NOT NULL AUTO_INCREMENT,
  date_collecte      DATETIME       NOT NULL,
  observation        VARCHAR(255)   NULL,
  statut             VARCHAR(255)   NOT NULL DEFAULT 'planifiee',
  distance_estimee   DECIMAL(10,2)  NULL COMMENT 'km',
  id_user            INT            NOT NULL,
  id_site_decharge   INT            NOT NULL,
  PRIMARY KEY (id_collecte),
  KEY idx_collecte_date (date_collecte),
  CONSTRAINT fk_collecte_agent
    FOREIGN KEY (id_user) REFERENCES `user` (id_user),
  CONSTRAINT fk_collecte_site
    FOREIGN KEY (id_site_decharge) REFERENCES site_decharge (id_site_decharge),
  CONSTRAINT chk_collecte_statut
    CHECK (statut IN ('planifiee', 'en_cours', 'cloturee'))
) ENGINE=InnoDB;

CREATE TABLE intervention (
  id_intervention  INT           NOT NULL AUTO_INCREMENT,
  date_prevue      DATE          NULL,
  date_cloture     DATE          NULL,
  resultat         VARCHAR(255)  NULL,
  ordre_passage    INT           NULL,
  id_collecte      INT           NULL,
  id_user          INT           NULL,
  id_signalement   INT           NOT NULL,
  PRIMARY KEY (id_intervention),
  KEY idx_interv_signalement (id_signalement),
  KEY idx_interv_collecte (id_collecte),
  UNIQUE KEY uq_ordre_dans_tournee (id_collecte, ordre_passage),
  CONSTRAINT fk_interv_collecte
    FOREIGN KEY (id_collecte) REFERENCES collecte (id_collecte),
  CONSTRAINT fk_interv_agent
    FOREIGN KEY (id_user) REFERENCES `user` (id_user),
  CONSTRAINT fk_interv_signalement
    FOREIGN KEY (id_signalement) REFERENCES signalement (id_signalement),
  CONSTRAINT chk_interv_resultat
    CHECK (resultat IN ('en_attente', 'ramasse', 'inaccessible', 'partiel')
           OR resultat IS NULL),
  CONSTRAINT chk_interv_ordre
    CHECK (ordre_passage IS NULL OR ordre_passage > 0)
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- Données de référence
-- -----------------------------------------------------------------------------

INSERT INTO commune (nom_commune) VALUES
  ('Abobo'),
  ('Adjamé'),
  ('Anyama'),
  ('Attécoubé'),
  ('Bingerville'),
  ('Cocody'),
  ('Koumassi'),
  ('Marcory'),
  ('Plateau'),
  ('Port-Bouët'),
  ('Treichville'),
  ('Yopougon');

INSERT INTO type_dechet (libelle, description) VALUES
  ('mixte',      'Dépôt composé de plusieurs natures'),
  ('ménager',    'Ordures ménagères'),
  ('plastique',  'Emballages et déchets plastiques'),
  ('gravats',    'Déblais, gravats, déchets de chantier');

-- Compte technique pour l'import CSV (pas d'habitant réel dans le fichier)
INSERT INTO `user` (nom, prenom, email, telephone, role, mot_de_passe) VALUES
  ('Système', 'Import', 'import@base-dechets.local', NULL, 'admin',
   '$2y$10$placeholder_hash_a_remplacer_en_production____');

INSERT INTO `user` (matricule, nom, prenom, disponibilite, email, telephone, role, mot_de_passe) VALUES
  ('AGT-001', 'Kouassi', 'Jean', 1, 'agent@base-dechets.local', '0700000000', 'agent',
   '$2y$10$placeholder_hash_a_remplacer_en_production____'),
  (NULL, 'Traoré', 'Awa', NULL, 'habitant@base-dechets.local', '0700000001', 'habitant',
   '$2y$10$placeholder_hash_a_remplacer_en_production____');

-- Site de décharge fictif (Akouédo) pour les tournées
INSERT INTO site_decharge (nom_site, etat, adresse, capacite, latitude, longitude) VALUES
  ('Centre d''enfouissement Akouédo', 'ouvert', 'Akouédo, Cocody', 50000, 5.3530000, -3.9600000);
