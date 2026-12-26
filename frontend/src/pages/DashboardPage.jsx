import { useCallback, useEffect, useState } from "react";
import { Activity, ArrowUp, CalendarDays, Check, ChevronRight, ClipboardList, MapPin, ShieldCheck, Truck } from "lucide-react";
import api from "../services/api";
import { apiError, fmt, pct, dateLabel, STATUS_LABEL, MONTH_NAMES, useAdminData, LoadError, LoadingBlock, MetricCard, PanelHeading, donutGradient, EmptyInline, EmptyChart } from "../components/adminShared";
import CoordinateMap from "../components/CoordinateMap";
import { ReportsTable } from "./SignalementsPage";

export default function Dashboard({ goTo, setNotice, onUpdated }) {
  const data = useAdminData();
  if (data.loading) return <LoadingBlock />;
  const s = data.stats || {};
  const done = Number(s.pct_traites) || 0;
  const untreated = Math.max((Number(s.total) || 0) - data.reports.filter((r) => r.statut === "traite").length, 0);
  const peak = Math.max(...data.months.map((m) => Number(m.nb) || 0), 1);
  const maxType = Math.max(...data.types.map((t) => Number(t.nb) || 0), 1);
  const maxCommune = Math.max(...data.communes.map((c) => Number(c.nb) || 0), 1);
  const monthDisplay = data.months.slice(-7);
  const latest = data.reports.slice(0, 5);
  return <div className="dashboard-view">
    {data.error && <LoadError message={data.error} />}
    <section className="welcome-strip"><div className="welcome-icon"><ShieldCheck size={20} /></div><div><strong>Un aperçu clair de la propreté à Abidjan</strong><span>Les indicateurs se mettent à jour à partir des données centralisées de vos signalements.</span></div><span className="welcome-date"><CalendarDays size={14} /> {new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" }).format(new Date())}</span></section>
    <section className="metrics-grid">
      <MetricCard label="Signalements reçus" value={fmt(s.total)} detail="Depuis le début de l’activité" icon={ClipboardList} tone="green" />
      <MetricCard label="Taux de traitement" value={pct(done)} detail={`${fmt(s.total ? Math.round(s.total * done / 100) : 0)} dossiers traités`} icon={Check} tone="mint" progress={done} />
      <MetricCard label="Délai moyen" value={s.delai_moyen == null ? "—" : `${Number(s.delai_moyen).toLocaleString("fr-FR")} j`} detail="Entre le signalement et l’enlèvement" icon={Activity} tone="amber" />
      <MetricCard label="À prendre en charge" value={fmt(untreated)} detail="Signalements non clôturés sur la page récente" icon={Truck} tone="blue" />
    </section>
    <section className="dashboard-columns dashboard-columns-main">
      <article className="panel chart-panel"><PanelHeading title="Évolution des signalements" subtitle="Volume de dépôts signalés par mois" action={<span className="period-tag"><span /> Données mensuelles</span>} />
        {monthDisplay.length ? <div className="monthly-chart"><div className="chart-y-labels"><span>{fmt(peak)}</span><span>{fmt(Math.round(peak * .66))}</span><span>{fmt(Math.round(peak * .33))}</span><span>0</span></div><div className="chart-plot"><div className="chart-grid-lines"><i /><i /><i /><i /></div><div className="bar-set">{monthDisplay.map((m, i) => { const n = Number(m.nb) || 0; const date = new Date(`${m.mois}-01T00:00:00`); return <div className="bar-column" key={m.mois}><div className="bar-value">{fmt(n)}</div><div className={`chart-bar${i === monthDisplay.length - 1 ? " bar-current" : ""}`} style={{ height: `${Math.max(n / peak * 88, 4)}%` }} title={`${fmt(n)} signalements`} /><span>{Number.isNaN(date.getTime()) ? m.mois : MONTH_NAMES[date.getMonth()]}</span></div>; })}</div></div></div> : <EmptyChart text="Les données mensuelles apparaîtront ici dès que des signalements seront enregistrés." />}
        <div className="chart-footnote"><Activity size={14} /> {data.months.length ? `${fmt(data.months.reduce((a, m) => a + Number(m.nb || 0), 0))} signalements comptabilisés sur ${data.months.length} mois` : "Aucune série temporelle disponible"}</div>
      </article>
      <article className="panel type-panel"><PanelHeading title="Types de déchets" subtitle="Répartition des dépôts signalés" action={<button className="text-action" onClick={() => goTo("analytics")}>Voir détails <ChevronRight size={14} /></button>} />
        {data.types.length ? <div className="donut-content"><div className="donut" style={{ background: donutGradient(data.types) }}><div><strong>{fmt(data.types.reduce((a, t) => a + Number(t.nb || 0), 0))}</strong><span>signalements</span></div></div><div className="legend-list">{data.types.slice(0, 5).map((t, i) => <div className="legend-row" key={t.libelle}><span className={`legend-dot dot-${i % 5}`} /><span className="legend-name">{t.libelle}</span><strong>{fmt(t.nb)}</strong><span>{pct(Number(t.nb) / Math.max(data.types.reduce((a, it) => a + Number(it.nb || 0), 0), 1) * 100)}</span></div>)}</div></div> : <EmptyInline text="Aucun type de déchet à afficher." />}
      </article>
    </section>
    <section className="dashboard-columns dashboard-columns-lower">
      <article className="panel communes-chart-panel"><PanelHeading title="Communes les plus touchées" subtitle="Répartition des signalements par commune" action={<span className="small-muted">{data.communes.length} communes actives</span>} />
        {data.communes.length ? <div className="rank-list">{data.communes.slice(0, 7).map((c, i) => <div className="rank-row" key={c.nom_commune}><span className="rank-name">{c.nom_commune}</span><div className="rank-track"><i style={{ width: `${Math.max(Number(c.nb) / maxCommune * 100, 2)}%` }} /></div><strong>{fmt(c.nb)}</strong></div>)}</div> : <EmptyInline text="Les communes apparaîtront après les premiers signalements." />}
      </article>
      <article className="panel map-card"><PanelHeading title="Carte des signalements" subtitle="Coordonnées GPS des derniers dossiers" action={<button className="icon-button subtle-icon" onClick={() => goTo("calendar")} aria-label="Ouvrir la carte"><ArrowUp size={15} /></button>} />
        <CoordinateMap rows={data.reports}/><div className="map-legend"><span><i/> Position GPS</span><span>{data.reports.filter((r)=>r.latitude != null && r.longitude != null).length} points</span></div>
      </article>
    </section>
    <section className="panel recent-panel"><PanelHeading title="Signalements récents" subtitle="Derniers dossiers transmis à l’administration" action={<button className="text-action" onClick={() => goTo("reports")}>Tous les signalements <ChevronRight size={14}/></button>} />
    {latest.length ? <ReportsTable rows={latest} compact onStatus={async (row, status) => { try { await api.put(`/signalements/${row.id_signalement}/statut`, { statut: status }); setNotice("Statut du signalement mis à jour."); onUpdated(); } catch (e) { setNotice(apiError(e)); } }} /> : <EmptyInline text="Aucun signalement récent à afficher." />}
    </section>
    <p className="source-note"><ShieldCheck size={13} /> Indicateurs calculés à partir de l’API Abidjan Clean. Les signalements sans coordonnées ne figurent pas sur la carte.</p>
  </div>;
}

export function ResponsibleDashboard({ goTo, setNotice, onUpdated }) {
  const data = useAdminData();
  if (data.loading) return <LoadingBlock/>;
  const stats = data.stats || {};
  const pending = data.reports.filter((row) => ["recu", "en_verification"].includes(row.statut)).length;
  const treated = data.reports.filter((row) => row.statut === "traite").length;
  const maxCommune = Math.max(...data.communes.map((row) => Number(row.nb) || 0), 1);
  const updateStatus = async (row, statut) => {
    try {
      await api.put(`/signalements/${row.id_signalement}/statut`, { statut });
      setNotice("Statut du signalement mis à jour.");
      onUpdated();
    } catch (error) { setNotice(apiError(error)); }
  };
  return <div className="dashboard-view">
    {data.error && <LoadError message={data.error}/>}
    <section className="welcome-strip"><div className="welcome-icon"><ShieldCheck size={20}/></div><div><strong>Suivi opérationnel du territoire</strong><span>Consulte les signalements et les indicateurs disponibles pour les communes d’Abidjan.</span></div></section>
    <section className="metrics-grid">
      <MetricCard label="Signalements au total" value={fmt(stats.total)} detail="Données centralisées par l’API" icon={ClipboardList} tone="green"/>
      <MetricCard label="Taux traités" value={pct(stats.pct_traites)} detail={`${treated} dossiers traités sur la page récente`} icon={Check} tone="mint" progress={stats.pct_traites}/>
      <MetricCard label="À vérifier" value={fmt(pending)} detail="Reçus ou en vérification, page récente" icon={Activity} tone="amber"/>
      <MetricCard label="Communes suivies" value={fmt(data.communes.length)} detail="Communes ayant des signalements" icon={MapPin} tone="blue"/>
    </section>
    <section className="dashboard-columns dashboard-columns-lower">
      <article className="panel communes-chart-panel"><PanelHeading title="Communes les plus signalées" subtitle="Répartition des signalements renvoyée par l’API" action={<button className="text-action" onClick={() => goTo("communes")}>Voir les communes <ChevronRight size={14}/></button>}/>
        {data.communes.length ? <div className="rank-list">{data.communes.slice(0, 8).map((row) => <div className="rank-row" key={row.nom_commune}><span className="rank-name">{row.nom_commune}</span><div className="rank-track"><i style={{ width: `${Math.max(Number(row.nb) / maxCommune * 100, 2)}%` }}/></div><strong>{fmt(row.nb)}</strong></div>)}</div> : <EmptyInline text="Aucune donnée communale à afficher."/>}
      </article>
      <article className="panel map-card"><PanelHeading title="Carte du territoire" subtitle="Positions GPS associées aux dossiers récents" action={<button className="text-action" onClick={() => goTo("calendar")}>Ouvrir la carte <ChevronRight size={14}/></button>}/><CoordinateMap rows={data.reports}/><div className="map-legend"><span><i/>Coordonnées GPS reçues</span><span>{data.reports.filter((row) => row.latitude != null && row.longitude != null).length} points</span></div></article>
    </section>
    <section className="panel recent-panel"><PanelHeading title="Signalements à suivre" subtitle="Mise à jour du statut depuis la liste récente" action={<button className="text-action" onClick={() => goTo("reports")}>Tous les dossiers <ChevronRight size={14}/></button>}/>{data.reports.length ? <ReportsTable rows={data.reports.slice(0, 8)} compact onStatus={updateStatus}/> : <EmptyInline text="Aucun signalement disponible."/>}</section>
  </div>;
}

export function AgentDashboard({ goTo, setNotice }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get("/signalements?page=1");
      setRows(Array.isArray(response.data) ? response.data : []);
      setError("");
    } catch (requestError) { setError(apiError(requestError)); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  if (loading) return <LoadingBlock/>;
  const open = rows.filter((row) => row.statut !== "traite").length;
  const verifying = rows.filter((row) => ["en_verification", "valide", "planifie"].includes(row.statut)).length;
  const done = rows.filter((row) => row.statut === "traite").length;
  const updateStatus = async (row, status) => {
    try {
      await api.put(`/signalements/${row.id_signalement}/statut`, { statut: status });
      setNotice("Statut du signalement mis à jour.");
      await load();
    } catch (requestError) { setNotice(apiError(requestError)); }
  };
  return <div className="dashboard-view">
    {error && <LoadError message={error} onRetry={load}/>}
    <section className="metrics-grid agent-metrics"><MetricCard label="Dossiers renvoyés" value={fmt(rows.length)} detail="Page 1 · 50 dossiers maximum" icon={ClipboardList} tone="green"/><MetricCard label="À traiter" value={fmt(open)} detail="Parmi les dossiers renvoyés" icon={Activity} tone="amber"/><MetricCard label="En cours" value={fmt(verifying)} detail="Vérification, validé ou planifié" icon={Truck} tone="blue"/><MetricCard label="Traités" value={fmt(done)} detail="Parmi les dossiers renvoyés" icon={Check} tone="mint"/></section>
    <div className="dashboard-columns dashboard-columns-lower"><article className="panel recent-panel"><PanelHeading title="Dossiers récents" subtitle="Tu peux modifier le statut depuis cette liste" action={<button className="text-action" onClick={()=>goTo("reports")}>Tous les dossiers <ChevronRight size={14}/></button>}/>{rows.length ? <ReportsTable rows={rows.slice(0,8)} compact onStatus={updateStatus}/> : <EmptyInline text="Aucun signalement renvoyé par l’API."/>}</article><article className="panel map-card"><PanelHeading title="Carte des signalements" subtitle="Positions GPS de la liste renvoyée"/><CoordinateMap rows={rows}/><div className="map-legend"><span><i/>Coordonnée GPS de l’API</span><span>{rows.filter((row)=>row.latitude != null && row.longitude != null).length} points</span></div></article></div>
    <button className="button button-outline agent-refresh" onClick={load}><Activity size={15}/> Actualiser les dossiers</button>
  </div>;
}

