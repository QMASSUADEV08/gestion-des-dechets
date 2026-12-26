import { useEffect, useState } from "react";
import { Activity, AlertCircle, Check, FileText, X } from "lucide-react";
import api from "../services/api";

export const STATUS_LABEL = { recu: "Reçu", en_verification: "En vérification", valide: "Validé", planifie: "Planifié", traite: "Traité", rejete: "Rejeté", doublon: "Doublon" };
export const STATUS_OPTIONS = ["recu", "en_verification", "valide", "planifie", "traite"];
export const MONTH_NAMES = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc"];
export const ROLE_LABEL = { admin: "Administrateur", responsable: "Responsable", agent: "Agent de collecte", citoyen: "Citoyen" };

export function fmt(value) { return new Intl.NumberFormat("fr-FR").format(Number(value) || 0); }
export function pct(value) { return `${Number(value || 0).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`; }
export function dateLabel(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short", year: "numeric" }).format(date);
}
export function initials(user) { return `${user?.prenom?.[0] || "A"}${user?.nom?.[0] || "C"}`.toUpperCase(); }
export function apiError(error) { return error.response?.data?.detail || error.message || "Une erreur est survenue."; }

export function useAdminData() {
  const [state, setState] = useState({ loading: true, error: "", stats: null, communes: [], types: [], months: [], reports: [] });
  useEffect(() => {
    let mounted = true;
    Promise.allSettled([
      api.get("/statistiques/globales"), api.get("/statistiques/communes"),
      api.get("/statistiques/types"), api.get("/statistiques/mois"), api.get("/signalements?page=1"),
    ]).then((results) => {
      if (!mounted) return;
      const [stats, communes, types, months, reports] = results;
      const firstError = results.find((result) => result.status === "rejected");
      setState({ loading: false, error: firstError ? apiError(firstError.reason) : "", stats: stats.status === "fulfilled" ? stats.value.data : null,
        communes: communes.status === "fulfilled" && Array.isArray(communes.value.data) ? communes.value.data : [],
        types: types.status === "fulfilled" && Array.isArray(types.value.data) ? types.value.data : [],
        months: months.status === "fulfilled" && Array.isArray(months.value.data) ? months.value.data : [],
        reports: reports.status === "fulfilled" && Array.isArray(reports.value.data) ? reports.value.data : [],
      });
    });
    return () => { mounted = false; };
  }, []);
  return state;
}

export function LoadError({ message, onRetry }) {
  return <div className="error-banner"><AlertCircle size={18}/><div><strong>Impossible de charger toutes les données</strong><span>{message || "Vérifie que FastAPI est démarré et que ce compte est autorisé."}</span></div>{onRetry && <button className="button button-outline" onClick={onRetry}>Réessayer</button>}</div>;
}
export function LoadingBlock() { return <div className="loading-block"><span className="spinner"/>Chargement des données de l’API…</div>; }
export function MetricCard({ label, value, detail, icon: Icon, tone, progress }) {
  return <article className="metric-card"><div className="metric-top"><span>{label}</span><span className={`metric-icon tone-${tone}`}><Icon size={17}/></span></div><div className="metric-value">{value}</div><div className="metric-detail">{detail}</div>{progress != null && <div className="metric-progress"><i style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}/></div>}</article>;
}
export function PanelHeading({ title, subtitle, action }) { return <div className="panel-heading"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action && <div className="panel-action">{action}</div>}</div>; }
export function donutGradient(rows) {
  const colors = ["#456f56", "#70947b", "#a3b8a5", "#d1d9cc", "#d8bd73"];
  const total = rows.reduce((sum, item) => sum + Number(item.nb || 0), 0) || 1;
  let start = 0;
  const segments = rows.map((row, index) => { const end = start + Number(row.nb || 0) / total * 100; const segment = `${colors[index % colors.length]} ${start}% ${end}%`; start = end; return segment; });
  return `conic-gradient(${segments.join(",")})`;
}
export function EmptyInline({ text }) { return <div className="empty-inline"><span className="empty-icon"><FileText size={19}/></span><span>{text}</span></div>; }
export function EmptyChart({ text }) { return <div className="empty-chart"><Activity size={22}/><span>{text}</span></div>; }
export function Modal({ title, onClose, children }) { return <div className="modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><div className="modal-card" role="dialog" aria-modal="true" aria-label={title}><div className="modal-heading"><h2>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Fermer"><X size={18}/></button></div>{children}</div></div>; }
export function downloadCsv(filename, headers, rows) {
  const escape = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  const content = `\uFEFF${[headers, ...rows].map((row) => row.map(escape).join(";")).join("\n")}`;
  const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a"); anchor.href = url; anchor.download = filename; anchor.click(); URL.revokeObjectURL(url);
}
