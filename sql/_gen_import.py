import csv
from pathlib import Path

src = Path(r"C:\Users\qmass\OneDrive\Desktop\app_l3\38_environnement_depots_dechets.csv")
out = Path(r"C:\Users\qmass\OneDrive\Desktop\app_l3\sql\import_signalements.sql")

communes = {
    "Abobo": 1,
    "Adjamé": 2,
    "Anyama": 3,
    "Attécoubé": 4,
    "Bingerville": 5,
    "Cocody": 6,
    "Koumassi": 7,
    "Marcory": 8,
    "Plateau": 9,
    "Port-Bouët": 10,
    "Treichville": 11,
    "Yopougon": 12,
}
types = {"mixte": 1, "ménager": 2, "plastique": 3, "gravats": 4}

rows = []
unknown_c = set()
unknown_t = set()
with src.open(encoding="utf-8-sig", newline="") as f:
    for r in csv.DictReader(f):
        c = r["commune"].strip()
        t = r["type"].strip()
        if c not in communes:
            unknown_c.add(c)
        if t not in types:
            unknown_t.add(t)
        rows.append(r)

if unknown_c or unknown_t:
    raise SystemExit(f"unknown communes={unknown_c} types={unknown_t}")


def sqlstr(s: str) -> str:
    return "'" + s.replace("\\", "\\\\").replace("'", "''") + "'"


lines = [
    "-- Import des 5000 signalements du CSV",
    "-- Prérequis : avoir exécuté base_dechets.sql",
    "USE base_dechets;",
    "SET NAMES utf8mb4;",
    "",
]

batch = 200
for i in range(0, len(rows), batch):
    chunk = rows[i : i + batch]
    lines.append(
        "INSERT INTO signalement (id_signalement, description, statut, "
        "date_signalement, latitude, longitude, adresse, volume_estime_m3, "
        "delai_enlevement_jours, id_commune, id_dechet, id_user) VALUES"
    )
    vals = []
    for r in chunk:
        sid = r["signalement_id"]
        date = r["date"].strip()
        lat = r["latitude"]
        lon = r["longitude"]
        vol = r["volume_estime_m3"]
        delay = r["delai_enlevement_jours"]
        idc = communes[r["commune"].strip()]
        idt = types[r["type"].strip()]
        vals.append(
            f"({sid}, NULL, 'ramasse', {sqlstr(date)}, {lat}, {lon}, "
            f"NULL, {vol}, {delay}, {idc}, {idt}, 1)"
        )
    lines.append(",\n".join(vals) + ";")
    lines.append("")

lines.append("ALTER TABLE signalement AUTO_INCREMENT = 5001;")
out.write_text("\n".join(lines), encoding="utf-8")
print(f"wrote {out} ({out.stat().st_size} bytes, {len(rows)} rows)")
