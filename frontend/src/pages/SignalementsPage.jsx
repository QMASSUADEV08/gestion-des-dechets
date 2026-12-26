import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, ChevronDown, ChevronLeft, ChevronRight, Download, Ellipsis, Filter, Search } from "lucide-react";
import api from "../services/api";
import { apiError, dateLabel, downloadCsv, STATUS_LABEL, STATUS_OPTIONS, LoadError, LoadingBlock, EmptyInline } from "../components/adminShared";

export function ReportsTable({ rows, compact = false, onStatus }) {
  const [editing, setEditing] = useState(null);
  return <div className={`table-scroll${compact ? " compact-table-scroll" : ""}`}><table className="data-table"><thead><tr><th>Signalement</th><th>Commune</th><th>Type de déchet</th><th>Date</th><th>Statut</th><th aria-label="Actions" /></tr></thead><tbody>{rows.map((row) => <tr key={row.id_signalement}><td><span className="report-id">#{String(row.id_signalement).padStart(4, "0")}</span></td><td>{row.nom_commune || "—"}</td><td><span className="waste-cell"><span className="waste-dot"/>{row.type_dechet || "—"}</span></td><td>{dateLabel(row.date_signalement)}</td><td>{onStatus && editing === row.id_signalement ? <select className="inline-status-select" autoFocus value={row.statut} onChange={(e) => { onStatus(row, e.target.value); setEditing(null); }} onBlur={() => setEditing(null)}>{STATUS_OPTIONS.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select> : <span className={`status-chip status-${row.statut || "recu"}`} onClick={() => onStatus && setEditing(row.id_signalement)} title={onStatus ? "Cliquer pour modifier le statut" : ""}><i/>{STATUS_LABEL[row.statut] || row.statut || "Reçu"}</span>}</td><td><button className="row-menu" aria-label={`Ouvrir le signalement ${row.id_signalement}`} onClick={() => onStatus ? setEditing(row.id_signalement) : undefined}><Ellipsis size={17}/></button></td></tr>)}</tbody></table></div>;
}

export default function Reports({ role, setNotice }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const res = await api.get(`/signalements?page=${page}${status ? `&statut=${encodeURIComponent(status)}` : ""}`); setRows(Array.isArray(res.data) ? res.data : []); }
    catch (e) { setError(apiError(e)); } finally { setLoading(false); }
  }, [page, status]);
  useEffect(() => { load(); }, [load]);
  const filtered = useMemo(() => rows.filter((r) => `${r.id_signalement} ${r.nom_commune} ${r.type_dechet} ${STATUS_LABEL[r.statut] || r.statut}`.toLowerCase().includes(query.toLowerCase())), [rows, query]);
  const exportRows = () => { if (!filtered.length) { setNotice("Aucun signalement disponible sur cette page pour l’export."); return; } downloadCsv("signalements-abidjan-clean.csv", ["id", "commune", "type_dechet", "date", "statut"], filtered.map((r) => [r.id_signalement, r.nom_commune, r.type_dechet, r.date_signalement, STATUS_LABEL[r.statut] || r.statut])); setNotice("Export CSV de la page téléchargé."); };
  const updateStatus = async (row, next) => { try { await api.put(`/signalements/${row.id_signalement}/statut`, { statut: next }); await load(); setNotice("Statut du signalement mis à jour."); } catch (e) { setNotice(apiError(e)); } };
  return <div className="section-view">{error && <LoadError message={error} onRetry={load}/>}<div className="list-toolbar"><div className="search-field"><Search size={16}/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher un signalement, une commune…"/></div><label className="select-filter"><Filter size={15}/><select value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }}><option value="">Tous les statuts</option>{STATUS_OPTIONS.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select><ChevronDown size={14}/></label>{role !== "agent" && <button className="button button-outline" onClick={exportRows}><Download size={15}/> Exporter CSV</button>}</div><section className="panel list-panel"><div className="list-panel-head"><div><strong>Signalements</strong><span>{loading ? "Chargement…" : `${filtered.length} dossiers affichés · 50 maximum par page`}</span></div><button className="button button-outline button-small" onClick={load}><Activity size={14}/> Actualiser</button></div>{loading ? <LoadingBlock/> : filtered.length ? <ReportsTable rows={filtered} onStatus={updateStatus}/> : <EmptyInline text="Aucun signalement ne correspond à votre recherche."/>}<div className="pagination"><span>Page {page} · Les pages suivantes sont chargées depuis l’API</span><div><button disabled={page <= 1 || loading} onClick={() => setPage((v) => v - 1)} aria-label="Page précédente"><ChevronLeft size={16}/></button><span>{page}</span><button disabled={rows.length < 50 || loading} onClick={() => setPage((v) => v + 1)} aria-label="Page suivante"><ChevronRight size={16}/></button></div></div></section></div>;
}

