import { useState } from "react";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, LockKeyhole, Mail } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import BrandMark from "../components/BrandMark";
import api from "../services/api";

export default function ActivateAccountPage() {
  const [searchParams] = useSearchParams();
  const legacyToken = searchParams.get("token") || "";
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [token, setToken] = useState(legacyToken);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageOk, setMessageOk] = useState(false);
  const [success, setSuccess] = useState(false);

  const verifyCode = async (event) => {
    event.preventDefault();
    setMessage("");
    setMessageOk(false);
    setLoading(true);
    try {
      const response = await api.post("/auth/verifier-code-activation", { email: email.trim(), code: code.trim() });
      setToken(response.data.token);
    } catch (error) {
      setMessage(error.response?.data?.detail || "Impossible de vérifier le code. Vérifie que FastAPI est démarré.");
    } finally { setLoading(false); }
  };

  const resendCode = async () => {
    setMessage("");
    setMessageOk(false);
    setLoading(true);
    try {
      const response = await api.post("/auth/renvoyer-code-activation", { email: email.trim() });
      setCode("");
      setMessage(response.data?.message || "Si le compte attend son activation, un nouveau code a été envoyé.");
      setMessageOk(true);
    } catch (error) {
      setMessage(error.response?.data?.detail || "Impossible de renvoyer le code. Réessaie dans un instant.");
    } finally { setLoading(false); }
  };

  const setNewPassword = async (event) => {
    event.preventDefault();
    setMessage("");
    if (!token) { setMessage("Vérifie d’abord le code reçu par email."); return; }
    if (password !== confirmation) { setMessage("Les deux mots de passe ne correspondent pas."); return; }
    if (password.length < 8) { setMessage("Le mot de passe doit contenir au moins 8 caractères."); return; }
    setLoading(true);
    try {
      const response = await api.post("/auth/activer-compte", { token, mot_de_passe: password });
      setMessage(response.data?.message || "Compte activé. Tu peux maintenant te connecter.");
      setSuccess(true);
    } catch (error) {
      setMessage(error.response?.data?.detail || "Le code ou le lien est invalide ou expiré. Demande une nouvelle invitation à l’administration.");
    } finally { setLoading(false); }
  };

  const passwordStep = Boolean(token) && !success;
  return <main className="login-page activate-page">
    <section className="login-visual"><div className="login-brand"><BrandMark className="login-mark"/><span><strong>Abidjan Clean</strong><small>ABIDJAN</small></span></div><div className="login-visual-copy"><span className="login-overline">ESPACE PROFESSIONNEL</span><h1>Bienvenue dans<br/>l’équipe <em>Abidjan Clean.</em></h1><p>Active ton compte pour accéder à tes outils de suivi des signalements.</p></div><div className="login-visual-footer">© 2026 Abidjan Clean <span>Plateforme de gestion</span></div><div className="visual-orbit orbit-a"/><div className="visual-orbit orbit-b"/></section>
    <section className="login-form-side"><div className="login-card activation-card"><div className="login-form-heading"><span className="login-mini-mark"><KeyRound size={19}/></span><span className="login-label">ACTIVATION DU COMPTE</span><h2>{success ? "Compte activé" : passwordStep ? "Crée ton mot de passe" : "Vérifie ton email"}</h2><p>{success ? "Ton compte est prêt. Tu peux retourner à la connexion." : passwordStep ? "Le code est validé. La création de ton mot de passe personnel est obligatoire pour terminer l’activation." : "Saisis l’adresse ayant reçu l’invitation et le code à usage unique envoyé par l’administration."}</p></div>
      {success ? <div className="activation-success"><CheckCircle2 size={21}/><p>{message}</p><Link className="button button-primary" to="/">Retour à la connexion</Link></div> : !passwordStep ? <form onSubmit={verifyCode}>
        <label htmlFor="activation-email">Adresse e-mail de l’invitation</label><div className="login-input-wrap"><Mail size={17}/><input id="activation-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" placeholder="nom@exemple.com" required/></div>
        <label htmlFor="activation-code">Code à usage unique</label><div className="login-input-wrap"><KeyRound size={17}/><input id="activation-code" type="text" inputMode="numeric" pattern="[0-9]{8}" maxLength={8} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 8))} placeholder="8 chiffres" autoComplete="one-time-code" required/></div>
        {message && <p className={messageOk ? "login-success" : "login-error"} role="status">{message}</p>}
        <button className="login-submit" type="submit" disabled={loading}>{loading ? "Vérification…" : "Valider le code"}<ArrowLeft size={17}/></button>
        <button className="activation-resend" type="button" onClick={resendCode} disabled={loading || !email.trim()}>{loading ? "Envoi…" : "Renvoyer un nouveau code"}</button>
      </form> : <form onSubmit={setNewPassword}>
        <label htmlFor="activation-password">Nouveau mot de passe</label><div className="login-input-wrap"><LockKeyhole size={17}/><input id="activation-password" type={visible ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} minLength={8} autoComplete="new-password" placeholder="8 caractères minimum" required/><button type="button" className="password-toggle" onClick={() => setVisible((value) => !value)} aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}>{visible ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div>
        <label htmlFor="activation-confirm">Confirmer le mot de passe</label><div className="login-input-wrap"><LockKeyhole size={17}/><input id="activation-confirm" type={visible ? "text" : "password"} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="new-password" placeholder="Répète le mot de passe" required/></div>
        {message && <p className="login-error" role="alert">{message}</p>}
        <button className="login-submit" type="submit" disabled={loading}>{loading ? "Activation…" : "Activer mon compte"}<CheckCircle2 size={17}/></button>
      </form>}
      <div className="login-form-footer"><Link to="/" className="activation-back"><ArrowLeft size={13}/> Retour à la connexion</Link><span><LockKeyhole size={13}/> Code utilisable une seule fois</span></div></div></section>
  </main>;
}
