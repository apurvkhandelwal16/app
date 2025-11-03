import { useEffect, useState } from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import LandingPage from "@/pages/LandingPage";
import Dashboard from "@/pages/Dashboard";
import HealthProfileForm from "@/pages/HealthProfileForm";
import ScreeningsCalendar from "@/pages/ScreeningsCalendar";
import TestResults from "@/pages/TestResults";
import Analytics from "@/pages/Analytics";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export const axiosInstance = axios.create({
  baseURL: API,
  withCredentials: true
});

function AuthHandler({ children }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const checkAuth = async () => {
      // Check if there's a session_id in URL fragment
      const hash = location.hash;
      if (hash && hash.includes('session_id=')) {
        const sessionId = hash.split('session_id=')[1].split('&')[0];
        try {
          const response = await axiosInstance.post('/auth/session', { session_id: sessionId });
          setUser(response.data.user);
          setIsAuthenticated(true);
          // Clean URL
          window.history.replaceState(null, '', location.pathname);
          navigate('/dashboard');
        } catch (error) {
          console.error('Session creation failed:', error);
          toast.error('Authentication failed');
          setIsLoading(false);
        }
        return;
      }

      // Check existing session
      try {
        const response = await axiosInstance.get('/auth/me');
        setUser(response.data);
        setIsAuthenticated(true);
      } catch (error) {
        setIsAuthenticated(false);
      } finally {
        setIsLoading(false);
      }
    };

    checkAuth();
  }, [location, navigate]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-teal-50 via-blue-50 to-white">
        <div className="animate-pulse text-teal-600 text-xl">Loading...</div>
      </div>
    );
  }

  return children({ isAuthenticated, user, setUser, setIsAuthenticated });
}

function ProtectedRoute({ children, isAuthenticated }) {
  if (!isAuthenticated) {
    return <Navigate to="/" replace />;
  }
  return children;
}

function App() {
  return (
    <div className="App">
      <Toaster position="top-right" richColors />
      <BrowserRouter>
        <AuthHandler>
          {({ isAuthenticated, user, setUser, setIsAuthenticated }) => (
            <Routes>
              <Route 
                path="/" 
                element={
                  isAuthenticated ? 
                    <Navigate to="/dashboard" replace /> : 
                    <LandingPage />
                } 
              />
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute isAuthenticated={isAuthenticated}>
                    <Dashboard user={user} setUser={setUser} setIsAuthenticated={setIsAuthenticated} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute isAuthenticated={isAuthenticated}>
                    <HealthProfileForm user={user} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/screenings"
                element={
                  <ProtectedRoute isAuthenticated={isAuthenticated}>
                    <ScreeningsCalendar user={user} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/results"
                element={
                  <ProtectedRoute isAuthenticated={isAuthenticated}>
                    <TestResults user={user} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/analytics"
                element={
                  <ProtectedRoute isAuthenticated={isAuthenticated}>
                    <Analytics user={user} />
                  </ProtectedRoute>
                }
              />
            </Routes>
          )}
        </AuthHandler>
      </BrowserRouter>
    </div>
  );
}

export default App;
