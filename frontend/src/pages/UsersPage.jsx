import { useCallback, useEffect, useState } from "react";
import { Activity, Check, Plus, Search, Users } from "lucide-react";
import api from "../services/api";
import { apiError, dateLabel, fmt, initials, LoadError, LoadingBlock, MetricCard, EmptyInline, Modal } from "../components/adminShared";

export default function UsersPage({ kind, currentUserId, setNotice }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [modal, setModal] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [busyRoleId, setBusyRoleId] = useState(null);
  const [busyDeleteId, setBusyDeleteId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [roleDrafts, setRoleDrafts] = useState({});
  const load = useCallback(async () => { setLoading(true); setError(""); try { const res = await api.get("/admin/utilisateurs"); const list = res.data.utilisateurs || []; setUsers(kind === "agents" ? list.filter((u) => ["agent","responsable"].includes(u.role)) : list.filter((u) => u.role === "citoyen")); } catch(e) { setError(apiError(e)); } finally { setLoading(false); } }, [kind]);
  useEffect(() => { load(); }, [load]);
  const filtered = users.filter((u) => `${u.nom} ${u.prenom} ${u.email} ${u.matricule || ""}`.toLowerCase().includes(query.toLowerCase()));
  const title = kind === "agents" ? "Agents et responsables" : "Comptes citoyens";
  const createUser = async (payload, role) => { try { await api.post(role === "agent" ? "/admin/agents" : "/admin/responsables", payload); setModal(false); await load(); setNotice(`Invitation envoyée à ${payload.email}.`); } catch(e) { setNotice(apiError(e)); } };
  const setActiveStatus = async (u) => { setBusyId(u.id_user); try { await api.put(`/admin/utilisateurs/${u.id_user}/statut`, { actif: !u.actif }); await load(); setNotice(`Compte ${u.actif ? "désactivé":"activé"}.`); } catch(e) { setNotice(apiError(e)); } finally { setBusyId(null); } };
  const saveRole = async (user) => {
    const nextRole = roleDrafts[user.id_user] || user.role;
    if (nextRole === user.role) return;
    setBusyRoleId(user.id_user);
    try {
      await api.put(`/admin/utilisateurs/${user.id_user}/role`, { role: nextRole });
      setRoleDrafts((current) => { const next = { ...current }; delete next[user.id_user]; return next; });
      await load();
      setNotice(`Rôle de ${user.prenom} ${user.nom} modifié : ${nextRole === "agent" ? "Agent de collecte" : "Responsable"}.`);
    } catch (requestError) { setNotice(apiError(requestError)); }
    finally { setBusyRoleId(null); }
  };
  const deleteUser = async () => {
    if (!deleteTarget) return;
    setBusyDeleteId(deleteTarget.id_user);
    try {
      await api.delete(`/admin/utilisateurs/${deleteTarget.id_user}`);
      const deletedName = `${deleteTarget.prenom} ${deleteTarget.nom}`;
      setDeleteTarget(null);
      await load();
      setNotice(`Le compte de ${deletedName} a été supprimé.`);
    } catch (requestError) { setNotice(apiError(requestError)); }
    finally { setBusyDeleteId(null); }
  };
  return <div className="section-view">
    {error && <LoadError message={error} onRetry={load}/>}
    <section className="user-summary-grid">
      <MetricCard label={kind === "agents" ? "Équipe opérationnelle" : "Citoyens inscrits"} value={fmt(users.length)} detail="Comptes enregistrés dans la plateforme" icon={Users} tone="green"/>
      <MetricCard label="Comptes actifs" value={fmt(users.filter((u) => u.actif).length)} detail="Accès actuellement activés" icon={Check} tone="mint"/>
      <MetricCard label="Invitations en attente" value={fmt(users.filter((u) => !u.actif).length)} detail="Compte créé, activation à confirmer" icon={Activity} tone="amber"/>
    </section>
    <section className="panel list-panel">
      <div className="users-heading"><div><h2>{title}</h2><p>Informations de compte issues de l’API d’administration</p></div>{kind === "agents" && <button className="button button-primary" onClick={() => setModal(true)}><Plus size={16}/> Créer un agent</button>}</div>
      <div className="list-toolbar"><div className="search-field"><Search size={16}/><input value={query} onChange={(e)=>setQuery(e.target.value)} placeholder="Rechercher un nom, email ou matricule…"/></div><button className="button button-outline" onClick={load}><Activity size={15}/> Actualiser</button></div>
      {loading ? <LoadingBlock/> : filtered.length ? <div className="table-scroll"><table className="data-table user-table">
        <thead><tr><th>Utilisateur</th><th>Matricule</th><th>Rôle</th><th>Inscription</th><th>Statut</th>{kind === "agents" && <th>Modifier le rôle</th>}<th>Compte</th><th>Suppression</th></tr></thead>
        <tbody>{filtered.map((u) => {
          const selectedRole = roleDrafts[u.id_user] || u.role;
          return <tr key={u.id_user}>
            <td><div className="user-cell"><span className="avatar user-avatar">{initials(u)}</span><span><strong>{u.prenom} {u.nom}</strong><small>{u.email}</small></span></div></td>
            <td>{u.matricule || "—"}</td><td><span className="role-chip">{u.role}</span></td><td>{dateLabel(u.date_inscription)}</td>
            <td><span className={`account-status ${u.actif ? "account-active":"account-pending"}`}><i/>{u.actif ? "Actif":"En attente"}</span></td>
            {kind === "agents" && <td><div className="role-editor"><select aria-label={`Nouveau rôle pour ${u.prenom} ${u.nom}`} value={selectedRole} disabled={busyRoleId === u.id_user} onChange={(e) => setRoleDrafts((current) => ({ ...current, [u.id_user]: e.target.value }))}><option value="agent">Agent de collecte</option><option value="responsable">Responsable</option></select><button className="button button-small button-role-save" disabled={busyRoleId === u.id_user || selectedRole === u.role} onClick={() => saveRole(u)}>{busyRoleId === u.id_user ? "…" : "Enregistrer"}</button></div></td>}
            <td><button className={`button button-small ${u.actif ? "button-outline":"button-soft"}`} disabled={busyId === u.id_user} onClick={() => setActiveStatus(u)}>{busyId === u.id_user ? "…" : u.actif ? "Désactiver":"Activer"}</button></td>
            <td><button className="button button-small button-danger" disabled={Number(u.id_user) === Number(currentUserId) || busyDeleteId === u.id_user} title={Number(u.id_user) === Number(currentUserId) ? "L’API interdit la suppression de votre propre compte" : "Supprimer ce compte"} onClick={() => setDeleteTarget(u)}>{busyDeleteId === u.id_user ? "…" : "Supprimer"}</button></td>
          </tr>;
        })}</tbody>
      </table></div> : <EmptyInline text="Aucun compte ne correspond à votre recherche."/>}
    </section>
    {kind === "agents" && modal && <CreateUserModal onClose={() => setModal(false)} onCreate={createUser}/>}
    {deleteTarget && <Modal title="Supprimer cet utilisateur ?" onClose={() => busyDeleteId == null && setDeleteTarget(null)}><p className="modal-intro">Tu vas supprimer le compte de <strong>{deleteTarget.prenom} {deleteTarget.nom}</strong> ({deleteTarget.email}). Cette action est définitive et sera envoyée à l’API d’administration.</p><div className="modal-actions"><button type="button" className="button button-outline" disabled={busyDeleteId === deleteTarget.id_user} onClick={() => setDeleteTarget(null)}>Annuler</button><button type="button" className="button button-danger" disabled={busyDeleteId === deleteTarget.id_user} onClick={deleteUser}>{busyDeleteId === deleteTarget.id_user ? "Suppression…" : "Supprimer le compte"}</button></div></Modal>}
  </div>;
}

function CreateUserModal({ onClose, onCreate }) {
  const [role, setRole] = useState("agent");
  const [form, setForm] = useState({ nom:"", prenom:"", email:"", telephone:"", matricule:"" });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const submit = async (e) => { e.preventDefault(); setSubmitting(true); setError(""); try { await onCreate(form, role); } catch(e2) { setError(apiError(e2)); } finally { setSubmitting(false); } };
  return <Modal title="Créer un compte professionnel" onClose={onClose}><p className="modal-intro">Une invitation d’activation sera envoyée par courriel. Le compte reste en attente jusqu’à la création du mot de passe.</p><form className="create-form" onSubmit={submit}><label>Profil<select value={role} onChange={(e)=>setRole(e.target.value)}><option value="agent">Agent de collecte</option><option value="responsable">Responsable</option></select></label><div className="form-row"><label>Prénom<input required value={form.prenom} onChange={(e)=>setForm({...form,prenom:e.target.value})} placeholder="Ex. Awa"/></label><label>Nom<input required value={form.nom} onChange={(e)=>setForm({...form,nom:e.target.value})} placeholder="Ex. Traoré"/></label></div><label>Adresse e-mail<input required type="email" value={form.email} onChange={(e)=>setForm({...form,email:e.target.value})} placeholder="nom@exemple.ci"/></label><div className="form-row"><label>Matricule<input required value={form.matricule} onChange={(e)=>setForm({...form,matricule:e.target.value})} placeholder="AGT-026"/></label><label>Téléphone<input value={form.telephone} onChange={(e)=>setForm({...form,telephone:e.target.value})} placeholder="07 00 00 00 00"/></label></div>{error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose}>Annuler</button><button className="button button-primary" disabled={submitting}>{submitting ? "Création…":"Créer le compte"}</button></div></form></Modal>;
}

