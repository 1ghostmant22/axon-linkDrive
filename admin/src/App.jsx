import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, NavLink, Navigate, useLocation } from 'react-router-dom';
import { LayoutDashboard, Car, Star, Receipt, LogOut, MapPin, ChevronRight, Users, PhoneCall, Tag, AlertTriangle, FileText, Settings, Megaphone, MessageSquareWarning, Trophy, Map, Gauge, CreditCard, BarChart2, BellRing, ShieldAlert, Sun, Moon, Menu, X } from 'lucide-react';
import { ThemeProvider, useTheme } from './contexts/ThemeContext';
import Dashboard     from './pages/Dashboard';
import Drivers       from './pages/Drivers';
import Reviews       from './pages/Reviews';
import Revenue       from './pages/Revenue';
import Rides         from './pages/Rides';
import Login         from './pages/Login';
import UsersPage     from './pages/Users';
import Dispatch      from './pages/Dispatch';
import Promos        from './pages/Promos';
import SosAlerts     from './pages/SosAlerts';
import Documents     from './pages/Documents';
import SettingsPage  from './pages/Settings';
import Announcements from './pages/Announcements';
import Disputes      from './pages/Disputes';
import Bonus         from './pages/Bonus';
import MapViewPage    from './pages/MapView';
import Pricing        from './pages/Pricing';
import Subscriptions  from './pages/Subscriptions';
import Analytics      from './pages/Analytics';
import PushBroadcast       from './pages/PushBroadcast';
import LicenseVerification from './pages/LicenseVerification';

const NAV = [
  { to: '/dashboard',     icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/map',           icon: Map,             label: 'Carte live' },
  { to: '/rides',         icon: MapPin,          label: 'Courses' },
  { to: '/drivers',       icon: Car,             label: 'Chauffeurs' },
  { to: '/documents',     icon: FileText,        label: 'Documents' },
  { to: '/reviews',       icon: Star,            label: 'Avis' },
  { to: '/revenue',       icon: Receipt,         label: 'Revenus' },
  { to: '/subscriptions', icon: CreditCard,      label: 'Abonnements' },
  { to: '/users',         icon: Users,           label: 'Utilisateurs' },
  { to: '/dispatch',      icon: PhoneCall,       label: 'Dispatch' },
  { to: '/promos',        icon: Tag,             label: 'Promos' },
  { to: '/pricing',       icon: Gauge,           label: 'Tarification' },
  { to: '/sos',           icon: AlertTriangle,        label: 'Alertes SOS' },
  { to: '/disputes',      icon: MessageSquareWarning, label: 'Litiges' },
  { to: '/bonus',         icon: Trophy,               label: 'Bonus' },
  { to: '/announcements', icon: Megaphone,            label: 'Annonces' },
  { to: '/analytics',     icon: BarChart2,            label: 'Analytiques' },
  { to: '/push',                 icon: BellRing,    label: 'Notifications push' },
  { to: '/license-verification', icon: ShieldAlert, label: 'Permis (anti-fraude)' },
  { to: '/settings',             icon: Settings,    label: 'Paramètres' },
];

const PAGE_TITLES = {
  '/dashboard':     'Tableau de bord',
  '/map':           'Carte temps réel',
  '/rides':         'Courses',
  '/drivers':       'Chauffeurs',
  '/documents':     'Documents Chauffeurs',
  '/reviews':       'Avis & Évaluations',
  '/revenue':       'Revenus & Finances',
  '/subscriptions': 'Abonnements Chauffeurs',
  '/users':         'Utilisateurs',
  '/dispatch':      'Dispatch',
  '/promos':        'Codes Promo',
  '/pricing':       'Tarification',
  '/sos':           'Alertes SOS',
  '/disputes':      'Litiges & Signalements',
  '/bonus':         'Bonus & Campagnes',
  '/announcements': 'Annonces',
  '/analytics':     'Analytiques',
  '/push':                 'Notifications Push',
  '/license-verification': 'Vérification des permis',
  '/settings':             'Paramètres',
};

function Sidebar({ onLogout, open, onClose }) {
  return (
    <>
      {/* Backdrop mobile — visible seulement quand la sidebar est ouverte, sous md */}
      {open && (
        <div
          className="fixed inset-0 bg-black/50 z-40 md:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-[240px] bg-surface-card border-r border-line flex flex-col py-6 shrink-0
          transform transition-transform duration-300 ease-in-out
          ${open ? 'translate-x-0' : '-translate-x-full'}
          md:static md:z-auto md:translate-x-0 md:w-[220px]`}
      >
        <div className="px-5 mb-8 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-accent/15 flex items-center justify-center">
                <span className="text-accent font-extrabold text-sm">A</span>
              </div>
              <div>
                <span className="text-accent font-bold text-base tracking-tight">AXON</span>
                <span className="text-fg font-bold text-base tracking-tight">LINK</span>
              </div>
            </div>
            <p className="text-fg-muted text-xs mt-1 pl-10">Admin Drive</p>
          </div>
          <button
            onClick={onClose}
            className="md:hidden w-8 h-8 rounded-lg flex items-center justify-center text-fg-muted hover:text-fg hover:bg-surface-hover transition-all shrink-0"
            title="Fermer le menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 min-h-0 overflow-y-auto px-3 space-y-0.5">
          <p className="text-fg-muted text-xs font-semibold uppercase tracking-widest px-3 mb-2">Menu</p>
          {NAV.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              onClick={onClose}
              className={({ isActive }) =>
                `group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all duration-200 ${
                  isActive
                    ? 'bg-accent/12 text-accent font-semibold shadow-sm shadow-accent/5'
                    : 'text-fg-muted hover:bg-white/[0.03] hover:text-fg'
                }`
              }
            >
              <Icon size={17} />
              {label}
              <ChevronRight size={13} className="ml-auto opacity-0 group-hover:opacity-50 transition-opacity" />
            </NavLink>
          ))}
        </nav>

        <div className="px-3 mt-4">
          <div className="border-t border-line pt-4 px-1">
            <button
              onClick={() => { onClose?.(); onLogout(); }}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-fg-muted hover:bg-danger/10 hover:text-danger w-full transition-all duration-200"
            >
              <LogOut size={17} />
              Déconnexion
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}

function Header({ onMenuClick }) {
  const { pathname } = useLocation();
  const title = PAGE_TITLES[pathname] || 'Axon Link Drive';
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="h-14 border-b border-line flex items-center px-4 md:px-6 shrink-0 bg-surface-card/50 backdrop-blur-sm">
      <button
        onClick={onMenuClick}
        className="md:hidden w-8 h-8 rounded-lg flex items-center justify-center text-fg-muted hover:text-fg hover:bg-surface-hover transition-all mr-3 shrink-0"
        title="Ouvrir le menu"
      >
        <Menu size={18} />
      </button>
      <h1 className="text-fg font-semibold text-base truncate">{title}</h1>
      <div className="ml-auto flex items-center gap-3">
        <button
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-fg-muted hover:text-fg hover:bg-surface-hover transition-all"
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>
        <div className="w-8 h-8 rounded-full bg-accent/15 flex items-center justify-center">
          <span className="text-accent text-xs font-bold">AD</span>
        </div>
      </div>
    </header>
  );
}

function Layout({ children, onLogout }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { pathname } = useLocation();

  // Ferme la sidebar mobile à chaque changement de page
  useEffect(() => { setSidebarOpen(false); }, [pathname]);

  return (
    <div className="flex h-screen bg-surface text-fg overflow-hidden">
      <Sidebar onLogout={onLogout} open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        <Header onMenuClick={() => setSidebarOpen(true)} />
        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}

function AppInner() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('admin_token');
    setIsAuthenticated(!!token);
    setChecking(false);
  }, []);

  const handleLogin = () => setIsAuthenticated(true);
  const handleLogout = () => {
    localStorage.removeItem('admin_token');
    setIsAuthenticated(false);
  };

  if (checking) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center">
        <div className="loader" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <BrowserRouter>
      <Layout onLogout={handleLogout}>
        <Routes>
          <Route path="/"          element={<Navigate to="/dashboard" />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/rides"     element={<Rides />} />
          <Route path="/drivers"   element={<Drivers />} />
          <Route path="/reviews"   element={<Reviews />} />
          <Route path="/revenue"   element={<Revenue />} />
          <Route path="/users"     element={<UsersPage />} />
          <Route path="/dispatch"      element={<Dispatch />} />
          <Route path="/promos"        element={<Promos />} />
          <Route path="/sos"           element={<SosAlerts />} />
          <Route path="/documents"     element={<Documents />} />
          <Route path="/settings"      element={<SettingsPage />} />
          <Route path="/announcements" element={<Announcements />} />
          <Route path="/disputes"      element={<Disputes />} />
          <Route path="/bonus"         element={<Bonus />} />
          <Route path="/map"           element={<MapViewPage />} />
          <Route path="/pricing"       element={<Pricing />} />
          <Route path="/subscriptions" element={<Subscriptions />} />
          <Route path="/analytics"     element={<Analytics />} />
          <Route path="/push"                 element={<PushBroadcast />} />
          <Route path="/license-verification" element={<LicenseVerification />} />
          <Route path="*"                     element={<Navigate to="/dashboard" />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppInner />
    </ThemeProvider>
  );
}
