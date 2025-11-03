import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { axiosInstance } from '@/App';
import { toast } from 'sonner';
import { ArrowLeft, Users, Activity, Calendar, FileText, TrendingUp, AlertCircle } from 'lucide-react';

function Analytics({ user }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    try {
      const [overviewRes, usersRes] = await Promise.all([
        axiosInstance.get('/analytics/overview'),
        axiosInstance.get('/analytics/users')
      ]);
      setOverview(overviewRes.data);
      setUsers(usersRes.data.users);
    } catch (error) {
      console.error('Failed to fetch analytics:', error);
      if (error.response?.status === 403) {
        toast.error('Admin access required');
        navigate('/dashboard');
      } else {
        toast.error('Failed to load analytics');
      }
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-teal-50 via-blue-50 to-white">
        <div className="animate-pulse text-teal-600 text-xl">Loading analytics...</div>
      </div>
    );
  }

  // Prepare registration trend data for last 7 days
  const last7Days = [];
  for (let i = 6; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const dateKey = date.toISOString().split('T')[0];
    last7Days.push({
      date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      count: overview?.registration_trend?.[dateKey] || 0
    });
  }

  const maxRegistrations = Math.max(...last7Days.map(d => d.count), 1);

  return (
    <div className="min-h-screen bg-gradient-to-br from-teal-50 via-blue-50 to-white py-8">
      <div className="container mx-auto px-4 max-w-7xl">
        {/* Header */}
        <div className="mb-8 fade-in">
          <Button
            data-testid="back-to-dashboard-btn"
            onClick={() => navigate('/dashboard')}
            variant="ghost"
            className="mb-4 rounded-full"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Dashboard
          </Button>
          <h1 className="text-3xl font-bold text-gray-800 mb-2">Analytics Dashboard</h1>
          <p className="text-gray-600">Track app usage and user engagement metrics</p>
        </div>

        {/* Key Metrics */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <Card data-testid="total-users-card" className="card-hover border-l-4 border-teal-500 slide-in-right">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Total Users</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-end justify-between">
                <div className="text-3xl font-bold text-teal-600">{overview?.total_users || 0}</div>
                <Users className="w-8 h-8 text-teal-500 opacity-50" />
              </div>
              <p className="text-xs text-gray-500 mt-2">Registered accounts</p>
            </CardContent>
          </Card>

          <Card data-testid="active-users-card" className="card-hover border-l-4 border-blue-500 slide-in-right" style={{animationDelay: '0.1s'}}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Active Users (7d)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-end justify-between">
                <div className="text-3xl font-bold text-blue-600">{overview?.active_users_7d || 0}</div>
                <Activity className="w-8 h-8 text-blue-500 opacity-50" />
              </div>
              <p className="text-xs text-gray-500 mt-2">{overview?.active_users_30d || 0} in last 30 days</p>
            </CardContent>
          </Card>

          <Card data-testid="profiles-card" className="card-hover border-l-4 border-purple-500 slide-in-right" style={{animationDelay: '0.2s'}}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Health Profiles</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-end justify-between">
                <div className="text-3xl font-bold text-purple-600">{overview?.total_profiles || 0}</div>
                <FileText className="w-8 h-8 text-purple-500 opacity-50" />
              </div>
              <p className="text-xs text-gray-500 mt-2">{overview?.profile_completion_rate || 0}% completion rate</p>
            </CardContent>
          </Card>

          <Card data-testid="screenings-card" className="card-hover border-l-4 border-emerald-500 slide-in-right" style={{animationDelay: '0.3s'}}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Total Screenings</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-end justify-between">
                <div className="text-3xl font-bold text-emerald-600">{overview?.total_screenings || 0}</div>
                <Calendar className="w-8 h-8 text-emerald-500 opacity-50" />
              </div>
              <p className="text-xs text-gray-500 mt-2">Screening recommendations</p>
            </CardContent>
          </Card>
        </div>

        {/* Charts Row */}
        <div className="grid lg:grid-cols-2 gap-6 mb-8">
          {/* Registration Trend */}
          <Card data-testid="registration-trend-card" className="glass fade-in">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-teal-600" />
                User Registration Trend (Last 7 Days)
              </CardTitle>
              <CardDescription>Daily new user signups</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {last7Days.map((day, idx) => (
                  <div key={idx} className="flex items-center gap-3">
                    <div className="w-20 text-sm text-gray-600">{day.date}</div>
                    <div className="flex-1 bg-gray-100 rounded-full h-8 overflow-hidden">
                      <div 
                        className="bg-gradient-to-r from-teal-500 to-blue-500 h-full flex items-center px-3 text-white text-sm font-medium transition-all duration-500"
                        style={{ width: `${(day.count / maxRegistrations) * 100}%`, minWidth: day.count > 0 ? '40px' : '0' }}
                      >
                        {day.count > 0 && day.count}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Test Results Breakdown */}
          <Card data-testid="test-results-card" className="glass fade-in">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-purple-600" />
                Test Results Overview
              </CardTitle>
              <CardDescription>Total: {overview?.total_test_results || 0} results</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {/* Normal Results */}
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-medium text-gray-700">Normal Results</span>
                    <span className="text-lg font-bold text-emerald-600">{overview?.test_results_breakdown?.normal || 0}</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-3 overflow-hidden">
                    <div 
                      className="bg-emerald-500 h-full transition-all duration-500"
                      style={{ 
                        width: `${overview?.total_test_results > 0 ? (overview?.test_results_breakdown?.normal / overview?.total_test_results * 100) : 0}%` 
                      }}
                    ></div>
                  </div>
                </div>

                {/* Abnormal Results */}
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-medium text-gray-700">Abnormal Results</span>
                    <span className="text-lg font-bold text-red-600">{overview?.test_results_breakdown?.abnormal || 0}</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-3 overflow-hidden">
                    <div 
                      className="bg-red-500 h-full transition-all duration-500"
                      style={{ 
                        width: `${overview?.total_test_results > 0 ? (overview?.test_results_breakdown?.abnormal / overview?.total_test_results * 100) : 0}%` 
                      }}
                    ></div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Screening Categories */}
        <Card data-testid="screening-categories-card" className="mb-8 glass fade-in">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-blue-600" />
              Screening Categories Distribution
            </CardTitle>
            <CardDescription>Most recommended screening types</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {Object.entries(overview?.screening_categories || {}).map(([category, count]) => (
                <div key={category} className="p-4 bg-gradient-to-br from-blue-50 to-teal-50 rounded-lg border border-blue-200">
                  <div className="text-2xl font-bold text-blue-700">{count}</div>
                  <div className="text-sm text-gray-600 mt-1">{category}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* User List */}
        <Card data-testid="user-list-card" className="glass fade-in">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="w-5 h-5 text-teal-600" />
              Recent Users
            </CardTitle>
            <CardDescription>User activity overview</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">User</th>
                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Email</th>
                    <th className="text-center py-3 px-4 text-sm font-semibold text-gray-700">Profile</th>
                    <th className="text-center py-3 px-4 text-sm font-semibold text-gray-700">Screenings</th>
                    <th className="text-center py-3 px-4 text-sm font-semibold text-gray-700">Results</th>
                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {users.slice(0, 10).map((userData, idx) => (
                    <tr key={userData.user_id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4 text-sm text-gray-800">{userData.name}</td>
                      <td className="py-3 px-4 text-sm text-gray-600">{userData.email}</td>
                      <td className="py-3 px-4 text-center">
                        {userData.has_profile ? (
                          <span className="inline-flex items-center justify-center w-6 h-6 bg-emerald-100 rounded-full">
                            <span className="text-emerald-600 text-xs">✓</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center justify-center w-6 h-6 bg-gray-100 rounded-full">
                            <span className="text-gray-400 text-xs">✕</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center text-sm text-gray-700">{userData.screening_count}</td>
                      <td className="py-3 px-4 text-center text-sm text-gray-700">{userData.result_count}</td>
                      <td className="py-3 px-4 text-sm text-gray-600">
                        {new Date(userData.created_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {users.length > 10 && (
                <div className="text-center py-4 text-sm text-gray-500">
                  Showing 10 of {users.length} users
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default Analytics;
