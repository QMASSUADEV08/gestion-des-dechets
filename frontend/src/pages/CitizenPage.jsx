import { useCallback, useEffect, useState } from "react";
import { Camera, CheckCircle2, ChevronRight, Clock3, FilePlus2, LocateFixed, MapPin, Recycle, Send, ShieldCheck } from "lucide-react";
import api from "../services/api";
import { apiError, dateLabel, EmptyInline, LoadError, LoadingBlock, MetricCard, PanelHeading, STATUS_LABEL } from "../components/adminShared";

const statusTone = { recu: "citizen-status-recu", en_verification: "citizen-status-progress", valide: "citizen-status-progress", planifie: "citizen-status-progress", traite: "citizen-status-done", rejete: "citizen-status-rejected", doublon: "citizen-status-rejected" };

function StatusPill({ status }) {
  return <span className={`citizen-status ${statusTone[status] || "citizen-status-recu"}`}><i/>{STATUS_LABEL[status] || status || "Reçu"}</span>;
}

function useMyReports() {
  const [state, setState] = useState({ rows: [], loading: true, error: "" });
  const load = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: "" }));
    try {
      const response = await api.get("/signalements?page=1");
      setState({ rows: Array.isArray(response.data) ? response.data : [], loading: false, error: "" });
    } catch (error) {
      setState((current) => ({ ...current, loading: false, error: apiError(error) }));
    }
  }, []);
  useEffect(() => { load(); }, [load]);
  return { ...state, load };
}

export function CitizenDashboard({ user, goTo }) {
  const { rows, loading, error } = useMyReports();
  if (loading) return <LoadingBlock/>;
  const treated = rows.filter((row) => row.statut === "traite").length;
  const inProgress = rows.filter((row) => ["en_verification", "valide", "planifie"].includes(row.statut)).length;
  return <div className="dashboard-view citizen-dashboard">
    {error && <LoadError message={error}/>}
    <section className="citizen-welcome"><div className="citizen-welcome-icon"><Recycle size={21}/></div><div><p>ESPACE CITOYEN</p><h2>Bonjour {user.prenom || ""} 👋</h2><span>Signale un dépôt, puis suis son évolution depuis ton espace.</span></div><button className="button button-primary" onClick={() => goTo("citizen-new")}><FilePlus2 size={15}/> Nouveau signalement</button></section>
    <section className="metrics-grid citizen-metrics">
      <MetricCard label="Mes signalements" value={rows.length} detail="Dossiers transmis" icon={FilePlus2} tone="green"/>
      <MetricCard label="En cours" value={inProgress} detail="En vérification ou planifiés" icon={Clock3} tone="amber"/>
      <MetricCard label="Traités" value={treated} detail="Collecte terminée" icon={CheckCircle2} tone="mint"/>
      <MetricCard label="Suivi sécurisé" value="Actif" detail="Tes dossiers personnels" icon={ShieldCheck} tone="blue"/>
    </section>
    <section className="panel citizen-recent-panel">
      <PanelHeading title="Mes signalements récents" subtitle="Les changements de statut apparaissent ici" action={<button className="text-action" onClick={() => goTo("citizen-reports")}>Tout voir <ChevronRight size={14}/></button>}/>
      {rows.length ? <div className="citizen-report-list">{rows.slice(0, 5).map((row) => <article className="citizen-report-row" key={row.id_signalement}><span className="citizen-report-pin"><MapPin size={16}/></span><div className="citizen-report-main"><strong>{row.type_dechet || "Dépôt signalé"} · {row.nom_commune || "Abidjan"}</strong><span>Signalement #{row.id_signalement} · {dateLabel(row.date_signalement)}</span></div><StatusPill status={row.statut}/></article>)}</div> : <EmptyInline text="Tu n’as pas encore envoyé de signalement."/>}
    </section>
  </div>;
}

export function CitizenReports() {
  const { rows, loading, error, load } = useMyReports();
  if (loading) return <LoadingBlock/>;
  return <div className="section-view citizen-history">
    {error && <LoadError message={error} onRetry={load}/>}
    <section className="panel citizen-history-panel"><PanelHeading title="Mes signalements" subtitle="Consulte l’état de traitement de tes dépôts"/>
      {rows.length ? <div className="citizen-report-list">{rows.map((row) => <article className="citizen-report-row citizen-history-row" key={row.id_signalement}><span className="citizen-report-pin"><MapPin size={16}/></span><div className="citizen-report-main"><strong>{row.type_dechet || "Dépôt signalé"} · {row.nom_commune || "Abidjan"}</strong><span>Signalement #{row.id_signalement} · {dateLabel(row.date_signalement)}{row.adresse ? ` · ${row.adresse}` : ""}</span></div><StatusPill status={row.statut}/></article>)}</div> : <EmptyInline text="Tu n’as pas encore envoyé de signalement."/>}
    </section>
  </div>;
}

export function CitizenReportForm({ goTo, onCreated, setNotice }) {
  const [communes, setCommunes] = useState([]);
  const [types, setTypes] = useState([]);
  const [form, setForm] = useState({ id_commune: "", id_dechet: "", description: "", adresse: "", latitude: "", longitude: "" });
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    Promise.all([api.get("/communes"), api.get("/types-dechets")]).then(([communeResponse, typeResponse]) => {
      if (!mounted) return;
      setCommunes(Array.isArray(communeResponse.data) ? communeResponse.data : []);
      setTypes(Array.isArray(typeResponse.data) ? typeResponse.data : []);
    }).catch((requestError) => { if (mounted) setError(apiError(requestError)); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);

  const setField = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const choosePhoto = (event) => {
    const file = event.target.files?.[0];
    setError("");
    if (!file) { setPhoto(null); setPreview(""); return; }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) { setError("Choisis une photo JPEG, PNG ou WebP."); event.target.value = ""; return; }
    if (file.size > 2 * 1024 * 1024) { setError("La photo doit faire 2 Mo maximum."); event.target.value = ""; return; }
    const reader = new FileReader();
    reader.onload = () => { setPhoto({ name: file.name, type: file.type, data: String(reader.result) }); setPreview(String(reader.result)); };
    reader.onerror = () => setError("La photo n’a pas pu être lue. Choisis un autre fichier.");
    reader.readAsDataURL(file);
  };

  const locateMe = () => {
    if (!navigator.geolocation) { setError("La géolocalisation n’est pas disponible sur cet appareil."); return; }
    setLocating(true); setError("");
    navigator.geolocation.getCurrentPosition((position) => {
      setForm((current) => ({ ...current, latitude: String(position.coords.latitude), longitude: String(position.coords.longitude) }));
      setLocating(false);
    }, () => { setError("Position non obtenue. Choisis ta commune et indique un repère dans l’adresse."); setLocating(false); }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
  };

  const submit = async (event) => {
    event.preventDefault(); setError("");
    if (!photo) { setError("Ajoute une photo du dépôt pour envoyer le signalement."); return; }
    setSubmitting(true);
    try {
      await api.post("/signalements", {
        description: form.description.trim(), id_commune: Number(form.id_commune), id_dechet: Number(form.id_dechet),
        latitude: form.latitude ? Number(form.latitude) : null, longitude: form.longitude ? Number(form.longitude) : null,
        adresse: form.adresse.trim() || null, photo_base64: photo.data, photo_nom: photo.name, photo_type_mime: photo.type,
      });
      setNotice("Ton signalement a été envoyé.");
      onCreated();
      goTo("citizen-reports");
    } catch (requestError) { setError(apiError(requestError)); }
    finally { setSubmitting(false); }
  };

  if (loading) return <LoadingBlock/>;
  return <div className="section-view citizen-form-view">
    {error && <LoadError message={error}/>}
    <form className="panel citizen-form-panel" onSubmit={submit}>
      <PanelHeading title="Signaler un dépôt sauvage" subtitle="Ajoute une photo et précise où se trouve le dépôt."/>
      <div className="citizen-form-grid">
        <label>Type de déchet<select required value={form.id_dechet} onChange={setField("id_dechet")}><option value="">Sélectionner un type</option>{types.map((type) => <option value={type.id_dechet} key={type.id_dechet}>{type.libelle}</option>)}</select></label>
        <label>Commune<select required value={form.id_commune} onChange={setField("id_commune")}><option value="">Sélectionner une commune</option>{communes.map((commune) => <option value={commune.id_commune} key={commune.id_commune}>{commune.nom_commune}</option>)}</select></label>
        <label className="citizen-form-wide">Description<textarea required minLength={5} maxLength={1000} rows={4} value={form.description} onChange={setField("description")} placeholder="Décris le dépôt et les repères utiles…"/></label>
        <label className="citizen-form-wide">Adresse ou repère local<input value={form.adresse} onChange={setField("adresse")} placeholder="Ex. près du marché, rue…"/></label>
        <div className="citizen-form-wide citizen-location"><div><strong>Position GPS</strong><span>{form.latitude && form.longitude ? `${Number(form.latitude).toFixed(5)}, ${Number(form.longitude).toFixed(5)}` : "Ajoute ta position ou indique une adresse."}</span></div><button className="button button-outline" type="button" onClick={locateMe} disabled={locating}><LocateFixed size={15}/>{locating ? "Localisation…" : "Utiliser ma position"}</button></div>
        <label className="citizen-form-wide citizen-photo-label">Photo du dépôt <span>Obligatoire · JPEG, PNG ou WebP · 2 Mo max</span><input type="file" accept="image/jpeg,image/png,image/webp" required={!photo} onChange={choosePhoto}/></label>
        {preview && <div className="citizen-photo-preview"><img src={preview} alt="Aperçu du dépôt signalé"/><span><Camera size={14}/>{photo?.name}</span></div>}
      </div>
      <div className="citizen-form-actions"><button className="button button-outline" type="button" onClick={() => goTo("dashboard")}>Annuler</button><button className="button button-primary" type="submit" disabled={submitting || !photo}>{submitting ? "Envoi en cours…" : "Envoyer le signalement"}<Send size={15}/></button></div>
    </form>
  </div>;
}
