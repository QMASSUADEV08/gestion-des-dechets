import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import api from "../services/api";
import CoordinateMap from "../components/CoordinateMap";
import { apiError, LoadError, LoadingBlock, PanelHeading } from "../components/adminShared";

export default function MapPage() {
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const response = await api.get(`/signalements?page=${page}`); setRows(Array.isArray(response.data) ? response.data : []); }
    catch (requestError) { setError(apiError(requestError)); }
    finally { setLoading(false); }
  }, [page]);
  useEffect(() => { load(); }, [load]);
  const points = rows.filter((row) => row.latitude != null && row.longitude != null);
  return <div className="section-view">{error && <LoadError message={error} onRetry={load}/>}<article className="panel full-map-panel"><PanelHeading title="Carte des signalements" subtitle={`Positions GPS de la page ${page} · 50 dossiers maximum par page`} action={<span className="period-tag"><span/>{points.length} points GPS</span>}/>{loading ? <LoadingBlock/> : <><CoordinateMap rows={points}/><div className="map-legend"><span><i/>Signalement géolocalisé</span><span>© OpenStreetMap contributors</span></div></>}<div className="pagination map-pagination"><span>Les coordonnées proviennent de latitude et longitude enregistrées avec chaque signalement.</span><div><button disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)} aria-label="Page précédente"><ChevronLeft size={16}/></button><span>Page {page}</span><button disabled={rows.length < 50 || loading} onClick={() => setPage((value) => value + 1)} aria-label="Page suivante"><ChevronRight size={16}/></button></div></div></article></div>;
}

