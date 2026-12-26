# Modèle : estimer le délai d'enlèvement (en jours) d'un dépôt
import pandas as pd
import joblib
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyRegressor
from sklearn.ensemble import RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.metrics import mean_absolute_error, root_mean_squared_error
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

# 1. Charger le dataset
df = pd.read_csv("38_environnement_depots_dechets.csv",
                 sep=None, engine="python", encoding="utf-8-sig")

# 2. Nettoyer : on retire les volumes et les délais à 0 (valeurs douteuses)
df = df[(df["volume_estime_m3"] > 0) & (df["delai_enlevement_jours"] > 0)].copy()
df["mois"] = pd.to_datetime(df["date"]).dt.month
print("Lignes utilisées :", len(df))

# 3. Entrées (X) et valeur à prédire (y)
texte = ["commune", "type"]
nombres = ["volume_estime_m3", "latitude", "longitude", "mois"]
X = df[texte + nombres]
y = df["delai_enlevement_jours"]

# 80 % pour apprendre, 20 % pour tester
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42)

# 4. Préparation : texte -> 0/1, nombres manquants -> médiane
preparation = ColumnTransformer([
    ("texte", OneHotEncoder(handle_unknown="ignore"), texte),
    ("nombres", SimpleImputer(strategy="median"), nombres),
])

# 5. Une référence simple et un vrai modèle
reference = DummyRegressor(strategy="median")
foret = RandomForestRegressor(n_estimators=200, min_samples_leaf=5,
                              random_state=42)

for nom, algo in [("Reference", reference), ("Random Forest", foret)]:
    modele = Pipeline([("preparation", preparation), ("algo", algo)])
    modele.fit(X_train, y_train)
    prediction = modele.predict(X_test)
    mae = mean_absolute_error(y_test, prediction)
    rmse = root_mean_squared_error(y_test, prediction)
    print(nom, "| MAE =", round(mae, 2), "| RMSE =", round(rmse, 2))

# 6. Sauvegarder le Random Forest (le dernier entraîné)
joblib.dump(modele, "modele_delai.joblib")
print("Modèle enregistré : modele_delai.joblib")
