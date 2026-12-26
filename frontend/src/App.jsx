import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import {
  Activity, Bell, Check, ChevronDown, ChevronRight, CircleHelp, ClipboardList,
  LayoutDashboard, LogOut, MapPin, Menu, Recycle, Sparkles, Truck, Users,
  UserRound, X,
} from "lucide-react";
import Login from "./pages/LoginPage";
import ActivateAccountPage from "./pages/ActivateAccountPage";
const Dashboard = lazy(() => import("./pages/DashboardPage"));
const ResponsibleDashboard = lazy(() => import("./pages/DashboardPage").then((module) => ({ default: module.ResponsibleDashboard })));
const AgentDashboard = lazy(() => import("./pages/DashboardPage").then((module) => ({ default: module.AgentDashboard })));
const Reports = lazy(() => import("./pages/SignalementsPage"));
const Communes = lazy(() => import("./pages/CommunesPage"));
const UsersPage = lazy(() => import("./pages/UsersPage"));
const Analytics = lazy(() => import("./pages/AnalyticsPage"));
const MapPage = lazy(() => import("./pages/MapPage"));
const CitizenDashboard = lazy(() => import("./pages/CitizenPage").then((module) => ({ default: module.CitizenDashboard })));
const CitizenReports = lazy(() => import("./pages/CitizenPage").then((module) => ({ default: module.CitizenReports })));
const CitizenReportForm = lazy(() => import("./pages/CitizenPage").then((module) => ({ default: module.CitizenReportForm })));
import BrandMark from "./components/BrandMark";
import { initials, LoadingBlock, Modal, ROLE_LABEL } from "./components/adminShared";
import "./App.css";

const adminNavItems = [
  { id: "dashboard", label: "Tableau de bord", icon: LayoutDashboard, group: "principal" },
  { id: "reports", label: "Gestion des signalements", icon: ClipboardList, group: "principal", badge: true },
  { id: "agents", label: "Gestion des agents", icon: Truck, group: "principal" },
  { id: "citizens", label: "Gestion des citoyens", icon: Users, group: "principal" },
  { id: "calendar", label: "Carte générale", icon: MapPin, group: "principal" },
  { id: "analytics", label: "Statistiques et IA", icon: Sparkles, group: "principal" },
  { id: "communes", label: "Gestion des communes", icon: MapPin, group: "principal" },
];
const responsibleNavItems = [adminNavItems[0], adminNavItems[1], adminNavItems[4], { ...adminNavItems[5], label: "Statistiques" }, adminNavItems[6]];
const agentNavItems = [{ ...adminNavItems[0], label: "Mon activité" }, { ...adminNavItems[1], label: "Signalements" }, adminNavItems[4]];
const citizenNavItems = [
  { id: "dashboard", label: "Mon espace", icon: LayoutDashboard, group: "principal" },
  { id: "citizen-new", label: "Nouveau signalement", icon: ClipboardList, group: "principal" },
  { id: "citizen-reports", label: "Mes signalements", icon: Recycle, group: "principal" },
];
function App() {
  return <BrowserRouter><Routes><Route path="/activer-compte" element={<ActivateAccountPage/>}/><Route path="*" element={<PortalApp/>}/></Routes></BrowserRouter>;
}

function PortalApp() {
  const [session, setSession] = useState(() => {
    try { return JSON.parse(localStorage.getItem("abidjan_session") || "null"); } catch { return null; }
  });
  const [active, setActive] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const onExpired = () => setSession(null);
    window.addEventListener("abidjan:session-expired", onExpired);
    return () => window.removeEventListener("abidjan:session-expired", onExpired);
  }, []);

  const handleLogin = (user) => {
    setSession(user);
    setActive("dashboard");
  };
  const signOut = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("abidjan_session");
    setSession(null);
  };

  if (!session) return <Login onLogin={handleLogin} />;
  if (!["admin", "responsable", "agent", "citoyen"].includes(session.role)) return <AccessDenied user={session} onSignOut={signOut} />;

  return <WorkspaceShell
    session={session} active={active} setActive={setActive}
    sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen}
    onSignOut={signOut} notice={notice} setNotice={setNotice}
  />;
}

function AccessDenied({ user, onSignOut }) {
  return <main className="access-denied"><BrandMark /><p className="eyebrow">ABIDJAN CLEAN · ADMINISTRATION</p><h1>Accès réservé à l’administration</h1><p>Le compte connecté ({user.email}) a le rôle « {user.role} ». Connectez-vous avec un compte administrateur pour accéder à cet espace.</p><button className="button button-primary" onClick={onSignOut}><LogOut size={16} /> Se déconnecter</button></main>;
}

function WorkspaceShell({ session, active, setActive, sidebarOpen, setSidebarOpen, onSignOut, notice, setNotice }) {
  const [dataTick, setDataTick] = useState(0);
  const [profileMenu, setProfileMenu] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const reload = useCallback(() => setDataTick((n) => n + 1), []);
  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(""), 4200);
    return () => window.clearTimeout(timer);
  }, [notice, setNotice]);

  const titles = {
    dashboard: ["Bonjour, bienvenue 👋", "Suivez l’activité de la collecte et les signalements sur votre territoire."],
    reports: ["Gestion des signalements", "Consultez les dépôts signalés et suivez leur traitement."],
    agents: ["Gestion des agents", "Gérez les accès des équipes de collecte."],
    citizens: ["Gestion des citoyens", "Consultez les comptes et les profils de la plateforme."],
    calendar: ["Carte générale", "Visualisez les signalements géolocalisés disponibles."],
    analytics: ["Statistiques", "Indicateurs descriptifs issus des données de l’API."],
    communes: ["Gestion des communes", "Suivez les signalements enregistrés pour chaque commune d’Abidjan."],
    "citizen-new": ["Nouveau signalement", "Décris le dépôt et ajoute sa photo et sa localisation."],
    "citizen-reports": ["Mes signalements", "Consulte le statut de tes signalements transmis."],
  };
  const roleNav = session.role === "admin" ? adminNavItems : session.role === "responsable" ? responsibleNavItems : session.role === "agent" ? agentNavItems : citizenNavItems;
  const roleTitle = active === "dashboard" && session.role === "agent" ? ["Mon espace agent", "Consulte les signalements accessibles et mets à jour leur statut."] : active === "dashboard" && session.role === "responsable" ? ["Espace responsable", "Pilote les signalements, les communes et les indicateurs du territoire."] : active === "dashboard" && session.role === "citoyen" ? ["Mon espace citoyen", "Signale les dépôts et suis leur prise en charge."] : titles[active] || titles.dashboard;
  const [title, subtitle] = roleTitle;

  return <div className="app-shell">
    <div className={`sidebar-backdrop${sidebarOpen ? " is-open" : ""}`} onClick={() => setSidebarOpen(false)} />
    <aside className={`sidebar${sidebarOpen ? " is-open" : ""}`}>
      <div className="brand-lockup"><BrandMark /><span><strong>Abidjan Clean</strong><small>ABIDJAN</small></span></div>
      <div className="nav-heading">{session.role === "admin" ? "ESPACE ADMINISTRATION" : session.role === "responsable" ? "ESPACE RESPONSABLE" : session.role === "citoyen" ? "ESPACE CITOYEN" : "ESPACE AGENT"}</div>
      <nav className="main-nav" aria-label="Navigation principale">
        {roleNav.map((item) => <button key={item.id} className={`nav-item${active === item.id ? " active" : ""}`} onClick={() => { setActive(item.id); setSidebarOpen(false); }}>
          <item.icon size={17} strokeWidth={1.9} /><span>{item.label}</span>
          {item.badge && <span className="nav-count">{dataTick ? "" : ""}</span>}
        </button>)}
      </nav>
      <div className="sidebar-spacer" />
      <div className="support-card"><div className="support-icon"><CircleHelp size={16} /></div><div><strong>Besoin d’aide ?</strong><span>Consultez le guide d’administration.</span></div><button aria-label="Aide" onClick={() => setHelpOpen(true)}><ChevronRight size={16} /></button></div>
      <div className="sidebar-bottom"><button className="nav-item" onClick={onSignOut}><LogOut size={17} /><span>Déconnexion</span></button><div className="side-foot">Abidjan Clean <span>Console d’administration · v1.0</span></div></div>
    </aside>
    <div className="workspace">
      <header className="topbar">
        <button className="mobile-menu icon-button" onClick={() => setSidebarOpen(true)} aria-label="Ouvrir le menu"><Menu size={20} /></button>
        <div className="breadcrumb"><span className="location-dot"><MapPin size={12} fill="currentColor" /></span><span>District autonome d’Abidjan</span><ChevronRight size={13} /><span className="crumb-current">{session.role === "admin" ? "Administration" : session.role === "responsable" ? "Espace responsable" : session.role === "citoyen" ? "Espace citoyen" : "Espace agent"}</span></div>
        <div className="topbar-actions"><button className="icon-button notification-button" aria-label="Notifications" onClick={() => setNotice("Aucune nouvelle notification.")}><Bell size={17} /><i /></button><div className="profile-wrap"><button className="profile-button" onClick={() => setProfileMenu((v) => !v)}><span className="avatar">{initials(session)}</span><span className="profile-copy"><strong>{session.prenom} {session.nom}</strong><small>{ROLE_LABEL[session.role]}</small></span><ChevronDown size={14} /></button>{profileMenu && <div className="profile-menu"><div className="menu-user"><strong>{session.prenom} {session.nom}</strong><span>{session.email}</span></div><button onClick={() => { setProfileMenu(false); setNotice("Les paramètres du profil seront disponibles prochainement."); }}><UserRound size={15} /> Mon profil</button><button onClick={onSignOut}><LogOut size={15} /> Se déconnecter</button></div>}</div></div>
      </header>
      <main className="content-area">
        <div className="page-heading"><div><p className="page-kicker">{session.role === "citoyen" ? "VOTRE ESPACE CITOYEN" : "VOTRE ESPACE DE PILOTAGE"}</p><h1>{title}</h1><p className="page-subtitle">{subtitle}</p></div><div className="page-actions">{active === "dashboard" && <button className="button button-outline" onClick={reload}><Activity size={15} /> Actualiser</button>}</div></div>
        <Suspense fallback={<LoadingBlock/>}>
          {active === "dashboard" && (session.role === "agent" ? <AgentDashboard key={dataTick} goTo={setActive} setNotice={setNotice} /> : session.role === "responsable" ? <ResponsibleDashboard key={dataTick} goTo={setActive} setNotice={setNotice} onUpdated={reload} /> : session.role === "citoyen" ? <CitizenDashboard key={dataTick} user={session} goTo={setActive} /> : <Dashboard key={dataTick} goTo={setActive} setNotice={setNotice} onUpdated={reload} />)}
          {session.role === "citoyen" && active === "citizen-new" && <CitizenReportForm goTo={setActive} onCreated={reload} setNotice={setNotice} />}
          {session.role === "citoyen" && active === "citizen-reports" && <CitizenReports key={dataTick} />}
          {active === "reports" && <Reports key={dataTick} role={session.role} setNotice={setNotice} />}
          {session.role !== "agent" && active === "communes" && <Communes key={dataTick} setNotice={setNotice} />}
          {session.role === "admin" && active === "agents" && <UsersPage key={`${dataTick}-agents`} kind="agents" currentUserId={session.id_user} setNotice={setNotice} />}
          {session.role === "admin" && active === "citizens" && <UsersPage key={`${dataTick}-citizens`} kind="citizens" currentUserId={session.id_user} setNotice={setNotice} />}
          {session.role !== "agent" && active === "analytics" && <Analytics key={dataTick} />}
          {active === "calendar" && <MapPage key={dataTick} />}
        </Suspense>
        <footer className="page-footer"><span>Données, photos et positions sont filtrées à la source selon votre rôle.</span><span>Dernière actualisation · <strong>{new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(new Date())}</strong></span></footer>
      </main>
    </div>
    {notice && <div className="toast" role="status"><Check size={17} />{notice}<button aria-label="Fermer" onClick={() => setNotice("")}><X size={15} /></button></div>}
    {helpOpen && <Modal title="Guide Abidjan Clean" onClose={() => setHelpOpen(false)}><p className="modal-intro">Utilise le menu pour consulter les signalements et les indicateurs de ton espace.</p><ul className="guide-list"><li>Les agents peuvent faire avancer le statut des signalements.</li><li>Les responsables suivent les communes, la carte et les signalements.</li><li>Les invitations agent et responsable contiennent un code à usage unique ; sa validation impose la création d’un mot de passe personnel.</li></ul></Modal>}
  </div>;
}

export default App;

