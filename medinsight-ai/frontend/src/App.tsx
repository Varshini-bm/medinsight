import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { CopilotProvider } from './contexts/CopilotContext';
import { AppLayout } from './components/layout/AppLayout';
import { ClinicalOverviewPage } from './pages/ClinicalOverviewPage';
import { PatientsPage } from './pages/PatientsPage';
import { AddPatientPage } from './pages/AddPatientPage';
import { HighRiskCommandCenterPage } from './pages/HighRiskCommandCenterPage';
import { PatientEhrPage } from './pages/PatientEhrPage';
import { RiskAssessmentPage } from './pages/RiskAssessmentPage';
import { ReportsPage } from './pages/ReportsPage';
import { MonthlyRiskReportPage } from './pages/MonthlyRiskReportPage';
import { AiChatPage } from './pages/AiChatPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { ApiDataSourcesPage } from './pages/ApiDataSourcesPage';
import { SystemHealthPage } from './pages/SystemHealthPage';
import { PostDischargePage } from './pages/PostDischargePage';
import { LoginPage } from './pages/LoginPage';
import { isRouteAllowedForRole, getDefaultRouteForRole } from './config/roleAccess';
import { UserRole } from './types/clinical';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const RoleRouteGuard: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-slate-900 text-white text-xs font-semibold">
        <div className="flex items-center gap-2">
          <span className="w-4 h-4 border-2 border-sky-500 border-t-transparent rounded-full animate-spin"></span>
          Authenticating clinical session...
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const role = user?.role as UserRole | undefined;

  // Strict route permission check
  if (!isRouteAllowedForRole(location.pathname, role)) {
    const defaultRoute = getDefaultRouteForRole(role);
    return <Navigate to={defaultRoute} replace />;
  }

  return <>{children}</>;
};

// Role-specific landing component for root '/'
const RoleIndexLanding: React.FC = () => {
  const { user } = useAuth();
  const role = user?.role;

  if (!isRouteAllowedForRole('/', role)) {
    const defaultRoute = getDefaultRouteForRole(role);
    return <Navigate to={defaultRoute} replace />;
  }

  return <ClinicalOverviewPage />;
};

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <CopilotProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />

              <Route
                path="/"
                element={
                  <RoleRouteGuard>
                    <AppLayout />
                  </RoleRouteGuard>
                }
              >
                <Route index element={<RoleIndexLanding />} />
                <Route path="patients" element={<PatientsPage />} />
                <Route path="patients/new" element={<AddPatientPage />} />
                <Route path="add-patient" element={<AddPatientPage />} />
                <Route path="post-discharge" element={<PostDischargePage />} />
                <Route path="patients/:id" element={<PatientEhrPage />} />
                <Route path="patients/:patientId/encounters/:encounterId/risk" element={<RiskAssessmentPage />} />
                <Route path="risk" element={<RiskAssessmentPage />} />
                <Route path="high-risk" element={<HighRiskCommandCenterPage />} />
                <Route path="ehr/:id" element={<PatientEhrPage />} />
                <Route path="reports" element={<ReportsPage />} />
                <Route path="risk-reports" element={<MonthlyRiskReportPage />} />
                <Route path="chat" element={<AiChatPage />} />
                <Route path="analytics" element={<AnalyticsPage />} />
                <Route path="integrations" element={<ApiDataSourcesPage />} />
                <Route path="system-health" element={<SystemHealthPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </CopilotProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
