import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { axiosInstance } from '@/App';
import { toast } from 'sonner';
import { Calendar, AlertCircle, CheckCircle, User, LogOut, FileText, TrendingUp, Activity, BarChart3 } from 'lucide-react';

const LOGO_URL = process.env.REACT_APP_LOGO_URL || "https://customer-assets.emergentagent.com/job_prevbuddy/artifacts/00mvtvc0_image.png";

function Dashboard({ user, setIsAuthenticated }) {
  const navigate = useNavigate();
  const [alerts, setAlerts] = useState({ overdue: [], upcoming: [], overdue_count: 0, upcoming_count: 0 });
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [alertsRes, profileRes, adminRes] = await Promise.all([
        axiosInstance.get('/screenings/alerts'),
        axiosInstance.get('/health-profile'),
        axiosInstance.get('/auth/is-admin').catch(() => ({ data: { is_admin: false } }))
      ]);
      setAlerts(alertsRes.data);
      setProfile(profileRes.data);
      setIsAdmin(adminRes.data.is_admin);
    } catch (error) {
      console.error('Failed to fetch data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await axiosInstance.post('/auth/logout');
      setIsAuthenticated(false);
      toast.success('Logged out successfully');
      navigate('/');
    } catch (error) {
      toast.error('Logout failed');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-teal-50 via-blue-50 to-white">
        <div className="animate-pulse text-teal-600 text-xl">Loading dashboard...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-teal-50 via-blue-50 to-white">
      {/* Header */}
      <header className="glass border-b border-gray-200 sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <img src={LOGO_URL} alt="LeadTime Healthcare" className="h-12 w-auto" />
            </div>
            <div className="flex items-center gap-4">
              <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-white rounded-full border border-gray-200">
                <img src={user?.picture || 'https://via.placeholder.com/32'} alt={user?.name} className="w-6 h-6 rounded-full" />
                <span className="text-sm font-medium text-gray-700">{user?.name}</span>
              </div>
              <Button
                data-testid="logout-btn"
                onClick={handleLogout}
                variant="outline"
                size="sm"
                className="rounded-full"
              >
                <LogOut className="w-4 h-4 mr-1" />
                Logout
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="container mx-auto px-4 py-8">
        {/* Welcome Section */}
        <div className="mb-8 fade-in">
          <h2 className="text-3xl font-bold text-gray-800 mb-2">Welcome back, {user?.name?.split(' ')[0]}!</h2>
          <p className="text-gray-600">Here's your health screening overview</p>
        </div>

        {/* No Profile Warning */}
        {!profile && (
          <Card data-testid="no-profile-card" className="mb-8 border-2 border-yellow-400 bg-yellow-50 fade-in">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-yellow-800">
                <AlertCircle className="w-5 h-5" />
                Complete Your Health Profile
              </CardTitle>
              <CardDescription className="text-yellow-700">
                Create your health profile to get personalized screening recommendations
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                data-testid="create-profile-btn"
                onClick={() => navigate('/profile')}
                className="bg-yellow-600 hover:bg-yellow-700 text-white rounded-full"
              >
                Create Profile Now
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Alert Summary Cards */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <Card data-testid="overdue-card" className="card-hover border-l-4 border-red-500 slide-in-right">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Overdue Tests</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-end justify-between">
                <div className="text-3xl font-bold text-red-600">{alerts.overdue_count}</div>
                <AlertCircle className="w-8 h-8 text-red-500 opacity-50" />
              </div>
            </CardContent>
          </Card>

          <Card data-testid="upcoming-card" className="card-hover border-l-4 border-blue-500 slide-in-right" style={{animationDelay: '0.1s'}}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Upcoming (30 days)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-end justify-between">
                <div className="text-3xl font-bold text-blue-600">{alerts.upcoming_count}</div>
                <Calendar className="w-8 h-8 text-blue-500 opacity-50" />
              </div>
            </CardContent>
          </Card>

          <Card data-testid="profile-status-card" className="card-hover border-l-4 border-teal-500 slide-in-right" style={{animationDelay: '0.2s'}}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Profile Status</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div className="text-lg font-bold text-teal-600">{profile ? 'Complete' : 'Incomplete'}</div>
                {profile ? <CheckCircle className="w-8 h-8 text-teal-500" /> : <AlertCircle className="w-8 h-8 text-gray-400" />}
              </div>
            </CardContent>
          </Card>

          <Card className="card-hover border-l-4 border-purple-500 slide-in-right" style={{animationDelay: '0.3s'}}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Quick Action</CardTitle>
            </CardHeader>
            <CardContent>
              <Button
                data-testid="view-calendar-btn"
                onClick={() => navigate('/screenings')}
                className="w-full bg-purple-600 hover:bg-purple-700 text-white rounded-full"
                size="sm"
              >
                View Calendar
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Action Buttons */}
        <div className={`grid sm:grid-cols-2 ${isAdmin ? 'lg:grid-cols-4' : 'lg:grid-cols-3'} gap-4 mb-8`}>
          <Button
            data-testid="manage-profile-btn"
            onClick={() => navigate('/profile')}
            className="h-24 bg-white hover:bg-gray-50 text-gray-800 border border-gray-200 rounded-xl flex flex-col items-center justify-center gap-2 card-hover"
            variant="outline"
          >
            <User className="w-6 h-6 text-teal-600" />
            <span className="font-semibold">Manage Profile</span>
          </Button>

          <Button
            data-testid="screening-calendar-btn"
            onClick={() => navigate('/screenings')}
            className="h-24 bg-white hover:bg-gray-50 text-gray-800 border border-gray-200 rounded-xl flex flex-col items-center justify-center gap-2 card-hover"
            variant="outline"
          >
            <Calendar className="w-6 h-6 text-blue-600" />
            <span className="font-semibold">Screening Calendar</span>
          </Button>

          <Button
            data-testid="test-results-btn"
            onClick={() => navigate('/results')}
            className="h-24 bg-white hover:bg-gray-50 text-gray-800 border border-gray-200 rounded-xl flex flex-col items-center justify-center gap-2 card-hover"
            variant="outline"
          >
            <FileText className="w-6 h-6 text-purple-600" />
            <span className="font-semibold">Test Results</span>
          </Button>

          {isAdmin && (
            <Button
              data-testid="analytics-btn"
              onClick={() => navigate('/analytics')}
              className="h-24 bg-white hover:bg-gray-50 text-gray-800 border border-gray-200 rounded-xl flex flex-col items-center justify-center gap-2 card-hover"
              variant="outline"
            >
              <BarChart3 className="w-6 h-6 text-orange-600" />
              <span className="font-semibold">Analytics</span>
            </Button>
          )}
        </div>

        {/* Overdue Tests */}
        {alerts.overdue.length > 0 && (
          <Card data-testid="overdue-tests-list" className="mb-8 border-2 border-red-200 fade-in">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-red-700">
                <AlertCircle className="w-5 h-5" />
                Overdue Tests Requiring Attention
              </CardTitle>
              <CardDescription>These screenings are past their due date</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {alerts.overdue.map((test, idx) => (
                  <div key={idx} className="flex items-center justify-between p-4 bg-red-50 rounded-lg border border-red-200">
                    <div>
                      <div className="font-semibold text-gray-800">{test.test_name}</div>
                      <div className="text-sm text-gray-600">{test.category} • {test.guideline_source}</div>
                      <div className="text-xs text-red-600 mt-1">Due: {new Date(test.next_due_date).toLocaleDateString()}</div>
                    </div>
                    <span className="badge badge-overdue">Overdue</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Upcoming Tests */}
        {alerts.upcoming.length > 0 && (
          <Card data-testid="upcoming-tests-list" className="fade-in">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-blue-700">
                <Calendar className="w-5 h-5" />
                Upcoming Tests (Next 30 Days)
              </CardTitle>
              <CardDescription>Plan ahead for these screenings</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {alerts.upcoming.map((test, idx) => (
                  <div key={idx} className="flex items-center justify-between p-4 bg-blue-50 rounded-lg border border-blue-200">
                    <div>
                      <div className="font-semibold text-gray-800">{test.test_name}</div>
                      <div className="text-sm text-gray-600">{test.category} • {test.guideline_source}</div>
                      <div className="text-xs text-blue-600 mt-1">Due: {new Date(test.next_due_date).toLocaleDateString()}</div>
                    </div>
                    <span className="badge badge-upcoming">Upcoming</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

export default Dashboard;
