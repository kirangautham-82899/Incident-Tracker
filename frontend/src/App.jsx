import { BrowserRouter, Routes, Route, Navigate, useLocation, Outlet } from 'react-router-dom';
import { useEffect, lazy, Suspense } from 'react';
import toast, { Toaster } from 'react-hot-toast';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import DashboardPage from './pages/DashboardPage';
import NotFoundPage from './pages/NotFoundPage';
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import { Spinner } from './components/ui';

// Heavier pages (maps, charts) are loaded on demand
const ReportPage = lazy(() => import('./pages/ReportPage'));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const MapPage = lazy(() => import('./pages/MapPage'));
const IncidentDetailPage = lazy(() => import('./pages/IncidentDetailPage'));
const AdminDashboardPage = lazy(() => import('./pages/admin/AdminDashboardPage'));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'));
const TermsPage = lazy(() => import('./pages/TermsPage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));
import useAuthStore from './stores/authStore';
import useIncidentStore from './stores/incidentStore';
import socketService from './utils/socket';
import { STATUS_LABELS, isStaff } from './utils/constants';
import { sameId } from './utils/helpers';

// Requires a logged-in user; optionally restricted to roles
const ProtectedRoute = ({ children, roles }) => {
  const { isAuthenticated, user } = useAuthStore();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  if (roles && !roles.includes(user?.role)) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
};

// Login and sign-up: once logged in, continue to the page that was asked for
const GuestRoute = ({ children }) => {
  const { isAuthenticated, user } = useAuthStore();
  const { state } = useLocation();
  if (isAuthenticated) {
    return <Navigate to={state?.from || (isStaff(user) ? '/admin' : '/dashboard')} replace />;
  }
  return children;
};

// Keeps the incident store in sync with the server and announces changes
const useRealtime = () => {
  const token = useAuthStore((s) => s.token);
  const refreshUser = useAuthStore((s) => s.refreshUser);

  useEffect(() => {
    socketService.connect(token);
  }, [token]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const { addIncident, updateIncident, removeIncident } = useIncidentStore.getState();
    const me = () => useAuthStore.getState().user;

    const offCreated = socketService.on('incident_created', (incident) => {
      addIncident(incident);
      if (sameId(incident.reporter?.userId, me())) return; // own report: the form already confirmed it
      const urgent = ['critical', 'high'].includes(incident.severity);
      toast(`New ${incident.severity} ${incident.type} incident: ${incident.title}`, {
        icon: urgent ? '🚨' : '📍'
      });
    });

    const onChanged = (incident) => {
      const previous = useIncidentStore.getState().incidents.find(i => i._id === incident._id);
      updateIncident(incident);
      // Tell the reporter when their incident's status changes
      if (previous && previous.status !== incident.status && sameId(incident.reporter?.userId, me())) {
        toast(`Your report "${incident.title}" is now ${STATUS_LABELS[incident.status]}`, { icon: '🔄' });
      }
    };
    const offUpdated = socketService.on('incident_updated', onChanged);
    const offVerified = socketService.on('incident_verified', onChanged);

    const offDeleted = socketService.on('incident_deleted', ({ _id }) => removeIncident(_id));

    const refreshAll = () => {
      useIncidentStore.getState().refresh();
      socketService.dispatchLocal('data_refresh'); // stats, analytics, comments and chat reload too
    };
    const offSync = socketService.on('sync', refreshAll);

    // Poll every 20 s while the live connection is down, and every 2 minutes
    // otherwise in case a live update was missed
    let ticks = 0;
    const poll = setInterval(() => {
      ticks += 1;
      if (document.visibilityState !== 'visible') return;
      if (!socketService.connected || ticks % 6 === 0) refreshAll();
    }, 20000);

    return () => {
      offCreated();
      offUpdated();
      offVerified();
      offDeleted();
      offSync();
      clearInterval(poll);
    };
  }, []);
};

// Shared chrome (navbar, footer). Keying the outlet by path replays each page's enter animation.
const AppLayout = ({ bare = false }) => {
  const { pathname } = useLocation();
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <div key={pathname} className="flex-1">
        <Suspense fallback={<Spinner className="min-h-[60vh]" />}>
          <Outlet />
        </Suspense>
      </div>
      {!bare && <Footer />}
    </div>
  );
};

const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);
  return null;
};

function App() {
  useRealtime();

  return (
    <BrowserRouter>
      <ScrollToTop />
      <Toaster
        position="bottom-center"
        gutter={10}
        containerStyle={{ zIndex: 4000 }}
        toastOptions={{
          duration: 4000,
          style: {
            background: '#0B1B36',
            color: '#fff',
            borderRadius: '10px',
            padding: '12px 16px',
            fontSize: '16px',
            fontWeight: 500,
            maxWidth: '460px',
            boxShadow: '0 18px 48px -18px rgba(11,27,54,0.6)'
          },
          success: { iconTheme: { primary: '#1DB584', secondary: '#fff' } },
          error: { iconTheme: { primary: '#F0394A', secondary: '#fff' }, duration: 6000 }
        }}
      />

      <Routes>
        {/* Full screen, with their own header */}
        <Route path="/login" element={<GuestRoute><LoginPage /></GuestRoute>} />
        <Route path="/signup" element={<GuestRoute><SignupPage /></GuestRoute>} />

        {/* Full-height tools: no footer */}
        <Route element={<AppLayout bare />}>
          <Route path="/map" element={<MapPage />} />
          <Route
            path="/admin"
            element={
              <ProtectedRoute roles={['admin', 'responder']}>
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />
        </Route>

        <Route element={<AppLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/report" element={<ReportPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/incident/:id" element={<IncidentDetailPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>

      </Routes>
    </BrowserRouter>
  );
}

export default App;
