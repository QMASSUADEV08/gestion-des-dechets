import { useState } from "react";
import { Activity, ClipboardList, Download, MapPin, Search } from "lucide-react";
import { fmt, pct, useAdminData, LoadError, LoadingBlock, MetricCard, PanelHeading, EmptyInline, downloadCsv } from "../components/adminShared";
import CoordinateMap from "../components/CoordinateMap";

export default function Communes({ setNotice }) {
  const { loading, error, communes, reports } = useAdminData();
  const [query, setQuery] = useState("");
  if (loading) return <LoadingBlock/>;

  const max = Math.max(...communes.map((commune) => Number(commune.nb) || 0), 1);
  const rows = communes.filter((commune) => commune.nom_commune.toLowerCase().includes(query.toLowerCase()));
  const exportData = () => {
    if (!rows.length) { setNotice("Aucune commune à exporter."); return; }
    downloadCsv("synthese-communes.csv", ["commune", "signalements"], rows.map((commune) => [commune.nom_commune, commune.nb]));
    setNotice("Synthèse des communes téléchargée.");
  };

  return <div className="section-view">
    {error && <LoadError message={error}/>}
    <section className="metrics-grid commune-metrics">
      <MetricCard label="Communes avec activité" value={`${communes.length} / 13`} detail="Communes présentes dans les signalements" icon={MapPin} tone="green"/>
      <MetricCard label="Signalements agrégés" value={fmt(communes.reduce((total, commune) => total + Number(commune.nb || 0), 0))} detail="Toutes les périodes disponibles" icon={ClipboardList} tone="blue"/>
      <MetricCard label="Commune la plus touchée" value={communes[0]?.nom_commune || "—"} detail={communes[0] ? `${fmt(communes[0].nb)} signalements` : "Aucune donnée disponible"} icon={Activity} tone="amber"/>
    </section>

    <div className="communes-layout">
      <section className="panel commune-table-panel">
        <PanelHeading title="Communes couvertes par Abidjan Clean" subtitle="Synthèse des signalements transmis à l’administration" action={<span className="table-total">{communes.length} lignes</span>}/>
        <div className="list-toolbar commune-toolbar">
          <div className="search-field"><Search size={16}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Rechercher une commune…"/></div>
          <button className="button button-outline button-small" onClick={exportData}><Download size={14}/> Exporter CSV</button>
        </div>
        {rows.length ? <div className="table-scroll"><table className="data-table commune-table">
          <thead><tr><th>Commune</th><th>Couverture</th><th>Signalements</th><th>Part du total</th><th>Indicateur</th></tr></thead>
          <tbody>{rows.map((commune, index) => {
            const total = communes.reduce((sum, item) => sum + Number(item.nb || 0), 0) || 1;
            return <tr key={commune.nom_commune}>
              <td><span className="commune-name"><span className={`commune-avatar ca-${index % 5}`}><MapPin size={13}/></span>{commune.nom_commune}</span></td>
              <td><div className="coverage-bar"><i style={{ width: `${Math.max(Number(commune.nb) / max * 100, 2)}%` }}/></div></td>
              <td><strong>{fmt(commune.nb)}</strong></td>
              <td>{pct(Number(commune.nb) / total * 100)}</td>
              <td><span className={`trend-tag ${index === 0 ? "trend-high" : "trend-normal"}`}><i/>{index === 0 ? "À surveiller" : "Suivi actif"}</span></td>
            </tr>;
          })}</tbody>
          <tfoot><tr><td>Total · {rows.length} communes</td><td></td><td>{fmt(rows.reduce((total, commune) => total + Number(commune.nb || 0), 0))}</td><td>100 %</td><td></td></tr></tfoot>
        </table></div> : <EmptyInline text="Aucune commune trouvée."/>}
      </section>

      <aside className="commune-side">
        <article className="panel territorial-map-panel">
          <PanelHeading title="Couverture territoriale" subtitle="Positions des signalements récents"/>
          <CoordinateMap rows={reports}/>
          <div className="map-legend"><span><i/>Signalement</span><span>{reports.filter((report) => report.latitude != null && report.longitude != null).length} points</span></div>
        </article>
        <article className="panel commune-focus">
          <span className="focus-kicker"><span/> Commune la plus touchée</span>
          <h3>{communes[0]?.nom_commune || "—"}</h3>
          <p>Nombre de signalements enregistrés</p>
          <div className="focus-number">{fmt(communes[0]?.nb)}</div>
          <div className="focus-progress"><i style={{ width: `${Math.max((Number(communes[0]?.nb) || 0) / max * 100, 0)}%` }}/></div>
          <div className="focus-caption"><span>Statistiques par commune</span></div>
        </article>
      </aside>
    </div>
  </div>;
}
