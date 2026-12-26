# Abidjan Clean — interface web

Chaque écran possède son composant dans `src/pages/` : connexion, activation de compte, tableau de bord, signalements, communes, agents/utilisateurs, statistiques et carte. Les composants réutilisés (logo, carte et éléments d'interface API) sont rangés dans `src/components/`.

## Démarrer l'API et le frontend

1. Démarre MySQL et crée la base attendue par l'API (`gestion_dechet`).
2. Dans `api_dechets/`, copie `.env.example` vers `.env`, renseigne les paramètres SMTP, puis démarre FastAPI depuis ce dossier :

   ```powershell
   uvicorn main:app --reload --host 127.0.0.1 --port 8000
   ```

3. Dans `frontend/`, copie `.env.example` vers `.env`, installe les dépendances et démarre Vite :

   ```powershell
   npm install
   npm run dev
   ```

L'interface appelle `VITE_API_URL` (par défaut `http://127.0.0.1:8000`). FastAPI autorise les origines locales `localhost:5173` et `127.0.0.1:5173`. Si Vite affiche une autre adresse/port, ajoute cette origine dans `api_dechets/.env` comme `FRONTEND_URL`.

## Activation par courriel

Quand l'administrateur crée un agent ou un responsable, l'API envoie un lien vers `/activer-compte?token=…`. Cette page demande un mot de passe puis appelle `POST /auth/activer-compte`. La connexion utilise `POST /auth/connexion` et le jeton reçu est envoyé en `Authorization: Bearer …` pour les routes protégées.

Pour que l'invitation fonctionne, `SMTP_EMAIL` et `SMTP_APP_PASSWORD` doivent être renseignés dans `api_dechets/.env`, et `FRONTEND_URL` doit correspondre à l'adresse de Vite. Si l'envoi du courriel échoue, l'API annule la création du compte et renvoie une erreur visible dans l'interface.

L'API actuelle ne déclare pas de route de réinitialisation de mot de passe ; le lien « mot de passe oublié » ne peut donc pas encore déclencher cette action.
