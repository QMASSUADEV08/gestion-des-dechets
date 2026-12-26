# API Gestion des déchets - version simple (étape 1)
# Lancer avec : uvicorn main:app --reload
# Documentation automatique : http://127.0.0.1:8000/docs

from fastapi import FastAPI, HTTPException, Depends, Request
from fastapi.responses import JSONResponse
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.middleware.cors import CORSMiddleware
import mysql.connector
from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime, timedelta, timezone
from time import monotonic
import secrets
from google.auth.transport.requests import Request
from google.oauth2 import id_token
from dotenv import load_dotenv
import smtplib
import base64
import binascii
from email.message import EmailMessage
import bcrypt
import hashlib
import hmac
import jwt
import os

load_dotenv()

app = FastAPI(title="API Gestion des déchets")

# Configuration de l'authentification JWT
SECRET_KEY = os.getenv("JWT_SECRET_KEY", "CLE_TEMPORAIRE_A_REMPLACER")
ALGORITHM = "HS256"
TOKEN_EXPIRE_MINUTES = 60

GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "")

SMTP_EMAIL = (os.getenv("SMTP_EMAIL") or "").strip()
# Gmail affiche parfois le mot de passe d'application en groupes séparés par
# des espaces. Ils ne font pas partie du secret à transmettre à SMTP.
SMTP_APP_PASSWORD = "".join((os.getenv("SMTP_APP_PASSWORD") or "").split())
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173").rstrip("/")
DERNIER_RENVOI_CODE: dict[str, float] = {}

def envoyer_email(destinataire, sujet, message):
    if not SMTP_EMAIL or not SMTP_APP_PASSWORD:
        print("Envoi email impossible : SMTP_EMAIL ou SMTP_APP_PASSWORD manquant.")
        return False

    email = EmailMessage()
    email["From"] = SMTP_EMAIL
    email["To"] = destinataire
    email["Subject"] = sujet
    email.set_content(message)

    try:
        with smtplib.SMTP("smtp.gmail.com", 587, timeout=10) as serveur:
            serveur.starttls()
            serveur.login(SMTP_EMAIL, SMTP_APP_PASSWORD)
            serveur.send_message(email)

        print("Email Abidjan Clean envoyé.")
        return True

    except Exception as erreur:
        print("Erreur d'envoi :", erreur)
        return False

@app.get("/test-email")
def test_email():
    resultat = envoyer_email(
        SMTP_EMAIL,
        "Test Gestion des déchets",
        "Félicitations ! L'envoi automatique des emails fonctionne."
    )

    if resultat:
        return {"message": "Email envoyé avec succès"}

    raise HTTPException(
        status_code=500,
        detail="Erreur lors de l'envoi de l'email"
    )
# Autorise l'application React (Vite ou Create React App) à appeler l'API
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        FRONTEND_URL.rstrip("/"),
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
    ],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Paramètres de connexion (XAMPP : utilisateur root, mot de passe vide)
CONFIG_BD = {
    "host": os.getenv("DB_HOST", "127.0.0.1"),
    "user": os.getenv("DB_USER", "root"),
    "password": os.getenv("DB_PASSWORD", ""),
    "database": os.getenv("DB_NAME", "gestion_dechet"),
    "connection_timeout": 5,
}


@app.exception_handler(mysql.connector.Error)
async def gerer_erreur_mysql(_request: Request, _erreur: mysql.connector.Error):
    return JSONResponse(
        status_code=503,
        content={"detail": "MySQL est indisponible ou la base gestion_dechet est inaccessible. Démarre MySQL dans XAMPP et vérifie la configuration DB_* du fichier .env."}
    )


def lire(sql, parametres=()):
    """Exécute un SELECT et renvoie la liste des lignes."""
    connexion = mysql.connector.connect(**CONFIG_BD)
    curseur = connexion.cursor(dictionary=True)
    curseur.execute(sql, parametres)
    lignes = curseur.fetchall()
    curseur.close()
    connexion.close()
    return lignes

# ---------- Protection JWT ----------

security = HTTPBearer(auto_error=False)

def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)
):
    # Vérifier la présence du token
    if credentials is None:
        raise HTTPException(
            status_code=401,
            detail="Vous devez être connecté"
        )

    token = credentials.credentials

    try:
        # Décoder et vérifier le token
        payload = jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[ALGORITHM]
        )

        id_user = int(payload.get("sub"))

    except (jwt.InvalidTokenError, TypeError, ValueError):
        raise HTTPException(
            status_code=401,
            detail="Token invalide ou expiré"
        )

    # Vérifier que l'utilisateur existe toujours
    utilisateurs = lire(
        """
        SELECT id_user, nom, prenom, email, role, actif
        FROM utilisateur
        WHERE id_user = %s
        """,
        (id_user,)
    )

    if not utilisateurs:
        raise HTTPException(
            status_code=401,
            detail="Utilisateur introuvable"
        )
    
    if utilisateurs[0]["actif"] == 0:
        raise HTTPException(
            status_code=403,
            detail="Votre compte est désactivé"
        )
    return utilisateurs[0]

# ---------- Vérification des rôles ----------

def verifier_roles(*roles_autorises):
    def verification(
        utilisateur: dict = Depends(get_current_user)
    ):
        if utilisateur["role"] not in roles_autorises:
            raise HTTPException(
                status_code=403,
                detail="Vous n'avez pas la permission d'accéder à cette fonctionnalité"
            )

        return utilisateur

    return verification


# Administrateur uniquement
verifier_admin = verifier_roles("admin")

# Agent, responsable et administrateur
verifier_agent = verifier_roles(
    "agent", "responsable", "admin"
)

# Responsable et administrateur
verifier_responsable = verifier_roles(
    "responsable", "admin"
)



# ---------- Modèle d'inscription ----------

class Inscription(BaseModel):
    nom: str
    prenom: str
    email: str
    telephone: Optional[str] = None
    matricule: Optional[str] = None
    mot_de_passe: str = Field(min_length=8)

class Connexion(BaseModel):
    identifiant: str
    mot_de_passe: str

class GoogleConnexion(BaseModel):
    credential: str

class CreationAgent(BaseModel):
    nom: str
    prenom: str
    email: str
    telephone: Optional[str] = None
    matricule: str

class CreationResponsable(BaseModel):
    nom: str
    prenom: str
    email: str
    telephone: Optional[str] = None
    matricule: str

class ActivationCompte(BaseModel):
    token: str
    mot_de_passe: str = Field(min_length=8)

class VerificationCodeActivation(BaseModel):
    email: str
    code: str = Field(min_length=8, max_length=8, pattern=r"^\d{8}$")

class RenvoiCodeActivation(BaseModel):
    email: str

class CreationSignalement(BaseModel):
    description: str
    id_dechet: int
    id_commune: int
    photo_base64: str = Field(min_length=1)
    photo_nom: str = Field(default="photo.jpg", max_length=255)
    photo_type_mime: str = Field(pattern=r"^image/(jpeg|png|webp)$")
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    adresse: Optional[str] = None
    volume_estime_m3: Optional[float] = None


class ModificationStatut(BaseModel):
    statut: str

class ModificationRole(BaseModel):
    role: str

class ModificationStatutCompte(BaseModel):
    actif: bool
#fonction d'enregistrement

def enregistrer(sql, parametres=()):
    connexion = mysql.connector.connect(**CONFIG_BD)
    curseur = connexion.cursor()

    try:
        curseur.execute(sql, parametres)
        connexion.commit()
        return curseur.lastrowid
    finally:
        curseur.close()
        connexion.close()


@app.post("/auth/activer-compte")
def activer_compte(donnees: ActivationCompte):

    token_hash = hashlib.sha256(
        donnees.token.encode()
    ).hexdigest()

    compte = lire(
        """
        SELECT id_user
        FROM utilisateur
        WHERE token_activation_hash = %s
        AND token_activation_expiration > NOW()
        AND (actif = 0 OR token_activation_expiration IS NOT NULL)
        """,
        (token_hash,)
    )

    if not compte:
        raise HTTPException(
            status_code=400,
            detail="Lien d'activation invalide ou expiré"
        )

    mot_de_passe_hash = bcrypt.hashpw(
        donnees.mot_de_passe.encode(),
        bcrypt.gensalt()
    ).decode()

    connexion = mysql.connector.connect(**CONFIG_BD)
    curseur = connexion.cursor()
    try:
        curseur.execute(
            """
            UPDATE utilisateur
            SET mot_de_passe_hash = %s,
                actif = 1,
                token_activation_hash = NULL,
                token_activation_expiration = NULL
            WHERE id_user = %s AND token_activation_hash = %s
              AND token_activation_expiration > NOW()
              AND (actif = 0 OR token_activation_expiration IS NOT NULL)
            """,
            (mot_de_passe_hash, compte[0]["id_user"], token_hash)
        )
        if curseur.rowcount != 1:
            connexion.rollback()
            raise HTTPException(status_code=400, detail="Ce code a déjà été utilisé ou a expiré.")
        connexion.commit()
    finally:
        curseur.close()
        connexion.close()

    return {
        "message": "Compte activé avec succès. Vous pouvez vous connecter."
    }


@app.post("/auth/verifier-code-activation")
def verifier_code_activation(donnees: VerificationCodeActivation):
    """Vérifie et consomme le code email, puis autorise la création du mot de passe."""
    code_hash = hmac.new(
        SECRET_KEY.encode(), donnees.code.encode(), hashlib.sha256
    ).hexdigest()
    code_hash_legacy = hashlib.sha256(donnees.code.encode()).hexdigest()
    compte = lire(
        """
        SELECT id_user, token_activation_hash FROM utilisateur
        WHERE email = %s AND token_activation_hash IN (%s, %s)
          AND token_activation_expiration > NOW()
          AND (actif = 0 OR token_activation_expiration IS NOT NULL)
        """,
        (donnees.email.strip().lower(), code_hash, code_hash_legacy)
    )
    if not compte:
        raise HTTPException(status_code=400, detail="Ce code ne correspond pas à cette adresse, a expiré ou a déjà été utilisé. Demande un nouveau code et utilise celui du dernier email reçu.")

    # Le code est remplacé dès sa première utilisation par un jeton aléatoire
    # temporaire destiné uniquement à la création du mot de passe.
    jeton_mot_de_passe = secrets.token_urlsafe(32)
    connexion = mysql.connector.connect(**CONFIG_BD)
    curseur = connexion.cursor()
    try:
        curseur.execute(
            """
            UPDATE utilisateur
            SET token_activation_hash = %s,
                token_activation_expiration = DATE_ADD(NOW(), INTERVAL 24 HOUR)
            WHERE id_user = %s AND token_activation_hash = %s
              AND token_activation_expiration > NOW()
              AND (actif = 0 OR token_activation_expiration IS NOT NULL)
            """,
            (hashlib.sha256(jeton_mot_de_passe.encode()).hexdigest(), compte[0]["id_user"], compte[0]["token_activation_hash"])
        )
        if curseur.rowcount != 1:
            connexion.rollback()
            raise HTTPException(status_code=400, detail="Ce code a déjà été utilisé ou a expiré.")
        connexion.commit()
    finally:
        curseur.close()
        connexion.close()
    return {"message": "Code vérifié. Crée maintenant ton mot de passe.", "token": jeton_mot_de_passe}


@app.post("/auth/renvoyer-code-activation")
def renvoyer_code_activation(donnees: RenvoiCodeActivation):
    """Renvoie un nouveau code sans révéler si une adresse est enregistrée."""
    email = donnees.email.strip().lower()
    maintenant = monotonic()
    reponse = {"message": "Si le compte existe et attend son activation, un nouveau code a été envoyé."}
    if maintenant - DERNIER_RENVOI_CODE.get(email, 0) < 60:
        raise HTTPException(status_code=429, detail="Attends une minute avant de demander un autre code.")
    DERNIER_RENVOI_CODE[email] = maintenant

    comptes = lire(
        """
        SELECT id_user, prenom FROM utilisateur
        WHERE email = %s AND role IN ('agent', 'responsable')
          AND (actif = 0 OR token_activation_expiration IS NOT NULL)
        """,
        (email,)
    )
    if not comptes:
        print("Renvoi activation ignoré : aucun compte agent/responsable en attente pour cette adresse.")
        return reponse

    code = f"{secrets.randbelow(100_000_000):08d}"
    code_hash = hmac.new(SECRET_KEY.encode(), code.encode(), hashlib.sha256).hexdigest()
    connexion = mysql.connector.connect(**CONFIG_BD)
    curseur = connexion.cursor()
    try:
        curseur.execute(
            """
            UPDATE utilisateur
            SET token_activation_hash = %s,
                token_activation_expiration = DATE_ADD(NOW(), INTERVAL 24 HOUR)
            WHERE id_user = %s
              AND (actif = 0 OR token_activation_expiration IS NOT NULL)
            """,
            (code_hash, comptes[0]["id_user"])
        )
        connexion.commit()
    finally:
        curseur.close()
        connexion.close()

    message = f"""
Bonjour,

Voici ton nouveau code à usage unique pour activer ton compte Abidjan Clean : {code}
Ouvre {FRONTEND_URL}/activer-compte, puis définis ton mot de passe après validation.
Ce code expire dans 24 heures. Le code précédent n'est plus valide.
"""
    email_envoye = envoyer_email(email, "Nouveau code d’activation - Abidjan Clean", message)
    if not email_envoye:
        DERNIER_RENVOI_CODE.pop(email, None)
        raise HTTPException(
            status_code=503,
            detail="L’email n’a pas pu être envoyé. Vérifie SMTP_EMAIL et le mot de passe d’application Gmail dans api_dechets/.env, sans espaces, puis réessaie."
        )
    return reponse
# ---------- Création d'un agent par l'administrateur ----------

@app.post("/admin/agents")
def creer_agent(
    donnees: CreationAgent,
    admin: dict = Depends(verifier_admin)
):

    # Code email à usage unique, valable 24 heures.
    code = f"{secrets.randbelow(100_000_000):08d}"
    token_hash = hmac.new(SECRET_KEY.encode(), code.encode(), hashlib.sha256).hexdigest()
    expiration = datetime.now() + timedelta(hours=24)

    # Mot de passe provisoire aléatoire inutilisable
    mot_de_passe_temp = bcrypt.hashpw(
        secrets.token_urlsafe(32).encode(),
        bcrypt.gensalt()
    ).decode()

    sql = """
        INSERT INTO utilisateur
        (matricule, nom, prenom, email, telephone,
         role, mot_de_passe_hash, actif,
         token_activation_hash, token_activation_expiration)
        VALUES (%s, %s, %s, %s, %s, 'agent', %s, 0, %s, %s)
    """

    try:
        id_user = enregistrer(sql, (
            donnees.matricule,
            donnees.nom,
            donnees.prenom,
            donnees.email.strip().lower(),
            donnees.telephone,
            mot_de_passe_temp,
            token_hash,
            expiration
        ))

        message = f"""
Bonjour {donnees.prenom},

Votre compte agent Abidjan Clean a été créé.
Ouvre la page d'activation : {FRONTEND_URL}/activer-compte
Puis saisis le code à 8 chiffres : {code}
Le code est à usage unique et expire dans 24 heures.
Après sa validation, tu devras créer ton mot de passe personnel.

Cordialement,
Administration Abidjan Clean.
"""

        email_envoye = envoyer_email(
            donnees.email.strip().lower(),
            "Activation de votre compte - Gestion des déchets",
            message
        )

        if not email_envoye:
            enregistrer(
                "DELETE FROM utilisateur WHERE id_user = %s",
                (id_user,)
            )

            raise HTTPException(
                status_code=500,
                detail="Email non envoyé. Le compte a été annulé."
            )

        return {
            "message": "Compte agent créé. Invitation envoyée par email.",
            "id_user": id_user,
            "role": "agent"
        }

    except mysql.connector.IntegrityError:
        raise HTTPException(
            status_code=409,
            detail="Cet email ou ce matricule est déjà utilisé"
        )
# ---------- Création d'un responsable par l'administrateur ----------
@app.post("/admin/responsables")
def creer_responsable(
    donnees: CreationResponsable,
    admin: dict = Depends(verifier_admin)
):

    # Code email à usage unique, valable 24 heures.
    code = f"{secrets.randbelow(100_000_000):08d}"
    token_hash = hmac.new(SECRET_KEY.encode(), code.encode(), hashlib.sha256).hexdigest()
    expiration = datetime.now() + timedelta(hours=24)

    mot_de_passe_temp = bcrypt.hashpw(
        secrets.token_urlsafe(32).encode(),
        bcrypt.gensalt()
    ).decode()

    sql = """
        INSERT INTO utilisateur
        (matricule, nom, prenom, email, telephone,
         role, mot_de_passe_hash, actif,
         token_activation_hash, token_activation_expiration)
        VALUES (%s, %s, %s, %s, %s, 'responsable', %s, 0, %s, %s)
    """

    try:
        id_user = enregistrer(sql, (
            donnees.matricule,
            donnees.nom,
            donnees.prenom,
            donnees.email.strip().lower(),
            donnees.telephone,
            mot_de_passe_temp,
            token_hash,
            expiration
        ))

        message = f"""
Bonjour {donnees.prenom},

Votre compte responsable Abidjan Clean a été créé.
Ouvre la page d'activation : {FRONTEND_URL}/activer-compte
Puis saisis le code à 8 chiffres : {code}
Le code est à usage unique et expire dans 24 heures.
Après sa validation, tu devras créer ton mot de passe personnel.

Cordialement,
Administration Abidjan Clean.
"""

        email_envoye = envoyer_email(
            donnees.email.strip().lower(),
            "Activation de votre compte - Gestion des déchets",
            message
        )

        if not email_envoye:
            enregistrer(
                "DELETE FROM utilisateur WHERE id_user = %s",
                (id_user,)
            )

            raise HTTPException(
                status_code=500,
                detail="Email non envoyé. Le compte a été annulé."
            )

        return {
            "message": "Compte responsable créé. Invitation envoyée par email.",
            "id_user": id_user,
            "role": "responsable"
        }

    except mysql.connector.IntegrityError:
        raise HTTPException(
            status_code=409,
            detail="Cet email ou ce matricule est déjà utilisé"
        )

    #---------- Liste des utilisateurs (admin) ----------
@app.get("/admin/utilisateurs")
def liste_utilisateurs(
    admin: dict = Depends(verifier_admin)
):

    sql = """
        SELECT id_user, matricule, nom, prenom, email,
               telephone, role, actif, date_inscription
        FROM utilisateur
        ORDER BY date_inscription DESC
    """

    utilisateurs = lire(sql)

    return {
        "total": len(utilisateurs),
        "utilisateurs": utilisateurs
    }

# ---------- Détails d'un utilisateur (admin) ----------
@app.get("/admin/utilisateurs/{id_user}")
def details_utilisateur(
    id_user: int,
    admin: dict = Depends(verifier_admin)
):

    sql = """
        SELECT id_user, matricule, nom, prenom, email,
               telephone, role, actif, date_inscription
        FROM utilisateur
        WHERE id_user = %s
    """

    utilisateurs = lire(sql, (id_user,))

    if not utilisateurs:
        raise HTTPException(
            status_code=404,
            detail="Utilisateur introuvable"
        )

    return utilisateurs[0]

# ---------- Modification du rôle d'un utilisateur (admin) ----------
@app.put("/admin/utilisateurs/{id_user}/role")
def modifier_role(
    id_user: int,
    donnees: ModificationRole,
    admin: dict = Depends(verifier_admin)
):

    roles_autorises = ["citoyen", "agent", "responsable", "admin"]

    if donnees.role not in roles_autorises:
        raise HTTPException(
            status_code=400,
            detail="Rôle invalide"
        )

    utilisateur = lire(
        "SELECT id_user FROM utilisateur WHERE id_user = %s",
        (id_user,)
    )

    if not utilisateur:
        raise HTTPException(
            status_code=404,
            detail="Utilisateur introuvable"
        )

    if id_user == admin["id_user"]:
        raise HTTPException(
            status_code=400,
            detail="Vous ne pouvez pas modifier votre propre rôle"
        )

    enregistrer(
        "UPDATE utilisateur SET role = %s WHERE id_user = %s",
        (donnees.role, id_user)
    )

    return {
        "message": "Rôle modifié avec succès",
        "nouveau_role": donnees.role
    }

# ---------- Modification du statut d'un compte (admin) ----------
@app.put("/admin/utilisateurs/{id_user}/statut")
def modifier_statut_compte(
    id_user: int,
    donnees: ModificationStatutCompte,
    admin: dict = Depends(verifier_admin)
):

    utilisateur = lire(
        "SELECT id_user FROM utilisateur WHERE id_user = %s",
        (id_user,)
    )

    if not utilisateur:
        raise HTTPException(
            status_code=404,
            detail="Utilisateur introuvable"
        )

    if id_user == admin["id_user"]:
        raise HTTPException(
            status_code=400,
            detail="Vous ne pouvez pas désactiver votre propre compte"
        )

    enregistrer(
        "UPDATE utilisateur SET actif = %s WHERE id_user = %s",
        (int(donnees.actif), id_user)
    )

    return {
        "message": "Statut du compte modifié avec succès",
        "actif": donnees.actif
    }

#---------- Suppression d'un utilisateur (admin) ----------
@app.delete("/admin/utilisateurs/{id_user}")
def supprimer_utilisateur(
    id_user: int,
    admin: dict = Depends(verifier_admin)
):

    utilisateur = lire(
        "SELECT id_user, role FROM utilisateur WHERE id_user = %s",
        (id_user,)
    )

    if not utilisateur:
        raise HTTPException(
            status_code=404,
            detail="Utilisateur introuvable"
        )

    if id_user == admin["id_user"]:
        raise HTTPException(
            status_code=400,
            detail="Vous ne pouvez pas supprimer votre propre compte"
        )

    enregistrer(
        "DELETE FROM utilisateur WHERE id_user = %s",
        (id_user,)
    )

    return {
        "message": "Utilisateur supprimé avec succès"
    }
# ---------- Inscription citoyen ----------

@app.post("/auth/inscription")
def inscription(donnees: Inscription):

    mot_de_passe_hash = bcrypt.hashpw(
        donnees.mot_de_passe.encode("utf-8"),
        bcrypt.gensalt()
    ).decode("utf-8")

    sql = """
        INSERT INTO utilisateur
        (matricule, nom, prenom, email, telephone,
         role, mot_de_passe_hash)
        VALUES (%s, %s, %s, %s, %s, 'citoyen', %s)
    """

    try:
        id_user = enregistrer(sql, (
            donnees.matricule or None,
            donnees.nom,
            donnees.prenom,
            donnees.email,
            donnees.telephone,
            mot_de_passe_hash
        ))

        return {
            "message": "Inscription réussie",
            "id_user": id_user
        }

    except mysql.connector.IntegrityError:
        raise HTTPException(
            status_code=409,
            detail="Cet email ou ce matricule est déjà utilisé"
        )


# ---------- Connexion utilisateur ----------

@app.post("/auth/connexion")
def connexion_utilisateur(donnees: Connexion):

    sql = """
       SELECT id_user, nom, prenom, email, matricule,
       role, mot_de_passe_hash, actif
        FROM utilisateur
        WHERE email = %s OR matricule = %s
        LIMIT 1
    """

    utilisateurs = lire(
        sql,
        (donnees.identifiant, donnees.identifiant)
    )

    if not utilisateurs:
        raise HTTPException(
            status_code=401,
            detail="Identifiant ou mot de passe incorrect"
        )

    utilisateur = utilisateurs[0]

    if not utilisateur["actif"]:
        raise HTTPException(
            status_code=403,
            detail="Votre compte n'est pas activé. Veuillez vérifier votre email."
        )

    mot_de_passe_valide = bcrypt.checkpw(
        donnees.mot_de_passe.encode("utf-8"),
        utilisateur["mot_de_passe_hash"].encode("utf-8")
    )

    if not mot_de_passe_valide:
        raise HTTPException(
            status_code=401,
            detail="Identifiant ou mot de passe incorrect"
        )

    expiration = datetime.now(timezone.utc) + timedelta(
        minutes=TOKEN_EXPIRE_MINUTES
    )

    token = jwt.encode(
        {
            "sub": str(utilisateur["id_user"]),
            "role": utilisateur["role"],
            "exp": expiration
        },
        SECRET_KEY,
        algorithm=ALGORITHM
    )

    return {
        "message": "Connexion réussie",
        "access_token": token,
        "token_type": "bearer",
        "utilisateur": {
            "id_user": utilisateur["id_user"],
            "nom": utilisateur["nom"],
            "prenom": utilisateur["prenom"],
            "email": utilisateur["email"],
            "role": utilisateur["role"]
        }
    }


# ---------- Connexion avec Google ----------

@app.post("/auth/google")
def connexion_google(donnees: GoogleConnexion):

    if not GOOGLE_CLIENT_ID:
        raise HTTPException(
            status_code=500,
            detail="Configuration Google manquante"
        )

    # Vérification du jeton fourni par Google
    try:
        infos = id_token.verify_oauth2_token(
            donnees.credential,
            Request(),
            GOOGLE_CLIENT_ID
        )
    except ValueError:
        raise HTTPException(
            status_code=401,
            detail="Jeton Google invalide"
        )

    # Vérifier que Google a confirmé l'adresse email
    if not infos.get("email_verified"):
        raise HTTPException(
            status_code=401,
            detail="Adresse email Google non vérifiée"
        )

    google_id = infos["sub"]
    email = infos["email"]

    # Rechercher un compte existant
    utilisateurs = lire(
        """
        SELECT id_user, nom, prenom, email, role, google_id
        FROM utilisateur
        WHERE google_id = %s OR email = %s
        LIMIT 1
        """,
        (google_id, email)
    )

    if utilisateurs:
        utilisateur = utilisateurs[0]

        # Empêcher l'association d'un autre compte Google
        if utilisateur["google_id"] not in (None, google_id):
            raise HTTPException(
                status_code=409,
                detail="Cet email est déjà associé à un autre compte Google"
            )

        # Associer Google au compte existant
        if utilisateur["google_id"] is None:
            enregistrer(
                """
                UPDATE utilisateur
                SET google_id = %s
                WHERE id_user = %s
                """,
                (google_id, utilisateur["id_user"])
            )

    else:
        # Création d'un nouveau compte citoyen
        nom = infos.get("family_name") or infos.get("name", "Citoyen")
        prenom = infos.get("given_name") or "Utilisateur"

        mot_de_passe_aleatoire = secrets.token_urlsafe(32)

        mot_de_passe_hash = bcrypt.hashpw(
            mot_de_passe_aleatoire.encode("utf-8"),
            bcrypt.gensalt()
        ).decode("utf-8")

        id_user = enregistrer(
            """
            INSERT INTO utilisateur
            (nom, prenom, email, role, google_id, mot_de_passe_hash)
            VALUES (%s, %s, %s, 'citoyen', %s, %s)
            """,
            (
                nom,
                prenom,
                email,
                google_id,
                mot_de_passe_hash
            )
        )

        utilisateur = {
            "id_user": id_user,
            "nom": nom,
            "prenom": prenom,
            "email": email,
            "role": "citoyen"
        }

    # Génération du JWT de notre application
    expiration = datetime.now(timezone.utc) + timedelta(
        minutes=TOKEN_EXPIRE_MINUTES
    )

    token = jwt.encode(
        {
            "sub": str(utilisateur["id_user"]),
            "role": utilisateur["role"],
            "exp": expiration
        },
        SECRET_KEY,
        algorithm=ALGORITHM
    )

    return {
        "message": "Connexion Google réussie",
        "access_token": token,
        "token_type": "bearer",
        "utilisateur": {
            "id_user": utilisateur["id_user"],
            "nom": utilisateur["nom"],
            "prenom": utilisateur["prenom"],
            "email": utilisateur["email"],
            "role": utilisateur["role"]
        }
    }


@app.get("/")
def accueil():
    lire("SELECT 1")
    return {"message": "API Abidjan Clean et MySQL sont disponibles"}


# ---------- Statistiques (tableau de bord) ----------

@app.get("/statistiques/globales")
def stats_globales(
    utilisateur: dict = Depends(verifier_agent)
):
    sql = """
        SELECT COUNT(*) AS total,
               ROUND(100 * SUM(statut = 'traite') / COUNT(*), 1) AS pct_traites,
               ROUND(AVG(delai_enlevement_jours), 1) AS delai_moyen
        FROM signalement
    """
    return lire(sql)[0]


@app.get("/statistiques/communes")
def stats_communes(
    utilisateur: dict = Depends(verifier_agent)
):
    sql = """
        SELECT c.nom_commune, COUNT(*) AS nb
        FROM signalement s
        JOIN commune c ON c.id_commune = s.id_commune
        GROUP BY c.nom_commune
        ORDER BY nb DESC
    """
    return lire(sql)


@app.get("/statistiques/types")
def stats_types(
    utilisateur: dict = Depends(verifier_agent)
):
    sql = """
        SELECT t.libelle, COUNT(*) AS nb
        FROM signalement s
        JOIN type_dechet t ON t.id_dechet = s.id_dechet
        GROUP BY t.libelle
        ORDER BY nb DESC
    """
    return lire(sql)


@app.get("/statistiques/mois")
def stats_mois(
    utilisateur: dict = Depends(verifier_agent)
):
    sql = """
        SELECT DATE_FORMAT(date_signalement, '%Y-%m') AS mois,
               COUNT(*) AS nb,
               ROUND(AVG(delai_enlevement_jours), 1) AS delai_moyen
        FROM signalement
        GROUP BY mois
        ORDER BY mois
    """
    return lire(sql)



# ---------- Création d'un signalement ----------

MAX_PHOTO_BYTES = 2 * 1024 * 1024

def decoder_photo_signalement(photo_base64: str, type_mime: str) -> bytes:
    contenu_encode = photo_base64.split(",", 1)[1] if photo_base64.startswith("data:") and "," in photo_base64 else photo_base64
    try:
        contenu = base64.b64decode(contenu_encode, validate=True)
    except (binascii.Error, ValueError):
        raise HTTPException(status_code=400, detail="Le fichier photo est invalide.")

    if not contenu or len(contenu) > MAX_PHOTO_BYTES:
        raise HTTPException(status_code=413, detail="La photo doit faire au maximum 2 Mo.")

    signatures = {
        "image/jpeg": contenu.startswith(b"\xff\xd8\xff"),
        "image/png": contenu.startswith(b"\x89PNG\r\n\x1a\n"),
        "image/webp": len(contenu) >= 12 and contenu[:4] == b"RIFF" and contenu[8:12] == b"WEBP",
    }
    if not signatures.get(type_mime, False):
        raise HTTPException(status_code=400, detail="Format de photo invalide. Utilise JPEG, PNG ou WebP.")
    return contenu


@app.get("/communes")
def liste_communes(utilisateur: dict = Depends(get_current_user)):
    return lire("SELECT id_commune, nom_commune FROM commune ORDER BY nom_commune")


@app.get("/types-dechets")
def liste_types_dechets(utilisateur: dict = Depends(get_current_user)):
    return lire("SELECT id_dechet, libelle FROM type_dechet ORDER BY libelle")

@app.post("/signalements")
def creer_signalement(
    donnees: CreationSignalement,
    utilisateur: dict = Depends(get_current_user)
):
    if utilisateur["role"] != "citoyen":
        raise HTTPException(
            status_code=403,
            detail="Seuls les citoyens peuvent créer un signalement"
        )

    photo = decoder_photo_signalement(donnees.photo_base64, donnees.photo_type_mime)
    nom_photo = os.path.basename(donnees.photo_nom.strip()) or "photo.jpg"
    connexion = mysql.connector.connect(**CONFIG_BD)
    curseur = connexion.cursor()
    try:
        curseur.execute(
            """
            INSERT INTO signalement
                (description, id_dechet, id_commune, latitude, longitude,
                 adresse, volume_estime_m3, id_user, statut)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, 'recu')
            """,
            (donnees.description, donnees.id_dechet, donnees.id_commune,
             donnees.latitude, donnees.longitude, donnees.adresse,
             donnees.volume_estime_m3, utilisateur["id_user"])
        )
        id_signalement = curseur.lastrowid
        curseur.execute(
            """
            INSERT INTO photo (nom_fichier, type_mime, taille, donnees, id_signalement)
            VALUES (%s, %s, %s, %s, %s)
            """,
            (nom_photo, donnees.photo_type_mime, len(photo), photo, id_signalement)
        )
        connexion.commit()
    except Exception:
        connexion.rollback()
        raise
    finally:
        curseur.close()
        connexion.close()

    return {
        "message": "Signalement créé avec succès",
        "id_signalement": id_signalement,
        "statut": "recu"
    }



# ---------- Liste des signalements ----------

@app.get("/signalements")
def liste_signalements(
    page: int = 1,
    statut: str = "",
    utilisateur: dict = Depends(get_current_user)
):
    """Liste des signalements selon le rôle."""

    if page < 1:
        raise HTTPException(
            status_code=400,
            detail="Numéro de page invalide"
        )

    debut = (page - 1) * 50

    sql = """
        SELECT s.id_signalement, s.date_signalement, s.statut,
               s.latitude, s.longitude, s.volume_estime_m3,
               s.delai_enlevement_jours,
               c.nom_commune, t.libelle AS type_dechet
        FROM signalement s
        JOIN commune c ON c.id_commune = s.id_commune
        JOIN type_dechet t ON t.id_dechet = s.id_dechet
        WHERE 1=1
    """

    parametres = []

    # Le citoyen voit uniquement ses signalements
    if utilisateur["role"] == "citoyen":
        sql += " AND s.id_user = %s"
        parametres.append(utilisateur["id_user"])

    # Filtrage facultatif par statut
    if statut:
        sql += " AND s.statut = %s"
        parametres.append(statut)

    sql += " ORDER BY s.id_signalement DESC LIMIT 50 OFFSET %s"
    parametres.append(debut)

    return lire(sql, parametres)



# ---------- Consulter un signalement ----------

@app.get("/signalements/{id_signalement}")
def un_signalement(
    id_signalement: int,
    utilisateur: dict = Depends(get_current_user)
):
    sql = """
        SELECT s.*, c.nom_commune,
               t.libelle AS type_dechet
        FROM signalement s
        JOIN commune c ON c.id_commune = s.id_commune
        JOIN type_dechet t ON t.id_dechet = s.id_dechet
        WHERE s.id_signalement = %s
    """

    lignes = lire(sql, (id_signalement,))

    if not lignes:
        raise HTTPException(
            status_code=404,
            detail="Signalement introuvable"
        )

    signalement = lignes[0]

    # Un citoyen ne consulte que ses propres signalements
    if (
        utilisateur["role"] == "citoyen"
        and signalement["id_user"] != utilisateur["id_user"]
    ):
        raise HTTPException(
            status_code=403,
            detail="Vous ne pouvez pas consulter ce signalement"
        )

    return signalement


# ---------- Modification du statut par un agent ----------

@app.put("/signalements/{id_signalement}/statut")
def modifier_statut(
    id_signalement: int,
    donnees: ModificationStatut,
    utilisateur: dict = Depends(verifier_agent)
):
    statuts_autorises = [
        "recu",
        "en_verification",
        "valide",
        "planifie",
        "traite"
    ]

    if donnees.statut not in statuts_autorises:
        raise HTTPException(
            status_code=400,
            detail="Statut non autorisé"
        )

    signalements = lire(
        "SELECT id_signalement, statut FROM signalement WHERE id_signalement = %s",
        (id_signalement,)
    )

    if not signalements:
        raise HTTPException(
            status_code=404,
            detail="Signalement introuvable"
        )

    ancien_statut = signalements[0]["statut"]

    date_prise_en_charge = None
    date_cloture = None

    if donnees.statut in ["en_verification", "valide", "planifie", "traite"]:
        date_prise_en_charge = datetime.now()

    if donnees.statut == "traite":
        date_cloture = datetime.now()

    enregistrer(
        """
        UPDATE signalement
        SET statut = %s,
            date_prise_en_charge = COALESCE(date_prise_en_charge, %s),
            date_cloture = %s
        WHERE id_signalement = %s
        """,
        (
            donnees.statut,
            date_prise_en_charge,
            date_cloture,
            id_signalement
        )
    )

    return {
        "message": "Statut modifié avec succès",
        "ancien_statut": ancien_statut,
        "nouveau_statut": donnees.statut
    }
