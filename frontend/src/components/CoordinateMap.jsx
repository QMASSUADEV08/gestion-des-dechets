import { useEffect } from "react";
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { STATUS_LABEL, dateLabel } from "./adminShared";

export default function CoordinateMap({ rows = [] }) {
  const points = rows.filter((row) => Number.isFinite(Number(row.latitude)) && Number.isFinite(Number(row.longitude)) && row.latitude != null && row.longitude != null);
  const center = [5.36, -4.02];
  return <div className="territory-map real-map">
    <MapContainer center={center} zoom={10} minZoom={8} maxZoom={18} scrollWheelZoom className="leaflet-map">
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19}/>
      <MapViewport points={points}/>
      {points.map((row) => <CircleMarker key={row.id_signalement} center={[Number(row.latitude), Number(row.longitude)]} radius={7} pathOptions={{ color: "#fff", weight: 2, fillColor: markerColor(row.statut), fillOpacity: .92 }}>
        <Popup><div className="map-popup"><strong>Signalement #{row.id_signalement}</strong><span>{row.nom_commune || "Commune non renseignée"}</span><span>{row.type_dechet || "Type non renseigné"} · {STATUS_LABEL[row.statut] || row.statut || "Reçu"}</span><small>{dateLabel(row.date_signalement)}{row.volume_estime_m3 != null ? ` · ${row.volume_estime_m3} m³` : ""}</small><code>{Number(row.latitude).toFixed(5)}, {Number(row.longitude).toFixed(5)}</code></div></Popup>
      </CircleMarker>)}
    </MapContainer>
    {!points.length && <div className="map-empty-overlay">Aucun signalement avec coordonnées GPS sur cette page.</div>}
  </div>;
}

function MapViewport({ points }) {
  const map = useMap();
  useEffect(() => {
    if (!points.length) {
      map.fitBounds([[5.08, -4.25], [5.61, -3.78]], { padding: [16, 16], maxZoom: 10 });
      return;
    }
    const bounds = L.latLngBounds(points.map((point) => [Number(point.latitude), Number(point.longitude)]));
    if (bounds.getNorthEast().equals(bounds.getSouthWest())) map.setView(bounds.getCenter(), 13);
    else map.fitBounds(bounds.pad(.12), { padding: [18, 18], maxZoom: 12 });
  }, [map, points]);
  return null;
}

function markerColor(status) {
  if (status === "traite") return "#608e62";
  if (status === "recu") return "#d49a44";
  if (status === "en_verification") return "#6390a0";
  return "#416c50";
}

