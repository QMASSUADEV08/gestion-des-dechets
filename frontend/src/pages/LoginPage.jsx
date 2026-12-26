
import React, { useState } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import BrandMark from "../components/BrandMark";
import api from "../services/api";

function Login({ onLogin }) {
  const [identifiant, setIdentifiant] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [message, setMessage] = useState("");
  const [chargement, setChargement] = useState(false);
  const [visible, setVisible] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setMessage("");
    setChargement(true);

    try {
      const response = await api.post("/auth/connexion", {
        identifiant: identifiant,
        mot_de_passe: motDePasse,
      });

      const token = response.data.access_token;

      localStorage.setItem("token", token);
      const utilisateur = response.data.utilisateur;
      localStorage.setItem("abidjan_session", JSON.stringify(utilisateur));
      onLogin?.(utilisateur);
    } catch (error) {
      setMessage(
        error.response?.data?.detail ||
        (error.code === "ECONNABORTED"
          ? "Le serveur met trop de temps à répondre. Vérifie que FastAPI et MySQL sont démarrés, puis réessaie."
          : "Impossible de joindre FastAPI. Vérifie que l’API fonctionne sur le port 8000.")
      );
    } finally {
      setChargement(false);
    }
  };

  return (
    <main className="login-page">
      <section className="login-visual">
        <div className="login-brand"><BrandMark className="login-mark"/>
            <span><strong>Abidjan Clean</strong>
            <small>ABIDJAN</small></span>
        </div>
        <div className="login-visual-copy">
            <span className="login-overline">DISTRICT AUTONOME D’ABIDJAN</span>
            <h1>Une ville plus propre<br/>commence <em>ensemble.</em></h1><p>La plateforme de pilotage des signalements et des opérations de collecte à Abidjan.</p>
            <div className="visual-stats"></div>
        </div>
            <div className="visual-orbit orbit-a"/><div className="visual-orbit orbit-b"/><div className="visual-leaf leaf-a"/><div className="visual-leaf leaf-b"/></section>
      <section className="login-form-side"><div className="login-card"><div className="login-form-heading"><span className="login-mini-mark"><LockKeyhole size={19}/></span><span className="login-label">ESPACE ABIDJAN CLEAN</span><h2>Connectez-vous</h2><p>Entrez vos identifiants pour accéder à votre espace de gestion.</p></div><form onSubmit={handleLogin}><label htmlFor="login-identity">Adresse e-mail ou matricule</label><div className="login-input-wrap"><Mail size={17}/><input id="login-identity" type="text" value={identifiant} onChange={(e)=>setIdentifiant(e.target.value)} placeholder="Votre adresse e-mail ou matricule" autoComplete="username" required/></div><label htmlFor="login-password">Mot de passe</label><div className="login-input-wrap"><LockKeyhole size={17}/><input id="login-password" type={visible ? "text":"password"} value={motDePasse} onChange={(e)=>setMotDePasse(e.target.value)} placeholder="Votre mot de passe" autoComplete="current-password" required/><button type="button" className="password-toggle" aria-label={visible ? "Masquer le mot de passe":"Afficher le mot de passe"} onClick={()=>setVisible(!visible)}>{visible ? <EyeOff size={17}/>:<Eye size={17}/>}</button></div><div className="login-meta"><span><i/>Connexion sécurisée</span><span className="login-support">Pour réinitialiser ton mot de passe, contacte l’administrateur.</span></div><button className="login-submit" type="submit" disabled={chargement}>{chargement ? "Connexion en cours…":"Se connecter"}<ArrowRight size={17}/></button>{message && <p className="login-error" role="alert">{message}</p>}</form><div className="login-form-footer"><span>Accès réservé aux utilisateurs autorisés</span><span>Le lien d’activation est envoyé par courriel</span></div></div></section>
    </main>
  );
}

export default Login;

