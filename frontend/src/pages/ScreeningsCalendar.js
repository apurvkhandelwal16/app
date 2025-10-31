import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { axiosInstance } from '@/App';
import { toast } from 'sonner';
import { ArrowLeft, Calendar, CheckCircle, AlertCircle, Filter } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

function ScreeningsCalendar({ user }) {
  const navigate = useNavigate();
  const [screenings, setScreenings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  useEffect(() => {
    fetchScreenings();
  }, []);

  const fetchScreenings = async () => {
    try {
      const response = await axiosInstance.get('/screenings');
      setScreenings(response.data);
    } catch (error) {
      console.error('Failed to fetch screenings:', error);
      toast.error('Failed to load screenings');
    } finally {
      setLoading(false);
    }
  };

  const handleMarkComplete = async (screeningId) => {
    try {
      await axiosInstance.put(`/screenings/${screeningId}/complete`);
      toast.success('Test marked as complete!');
      fetchScreenings();
    } catch (error) {
      toast.error('Failed to update test');
    }
  };

  const getStatusInfo = (dueDate) => {
    const now = new Date();
    const due = new Date(dueDate);
    const diffDays = Math.ceil((due - now) / (1000 * 60 * 60 * 24));
    
    if (diffDays < 0) {
      return { status: 'overdue', label: 'Overdue', class: 'badge-overdue' };
    } else if (diffDays <= 30) {
      return { status: 'upcoming', label: 'Upcoming', class: 'badge-upcoming' };
    } else {
      return { status: 'scheduled', label: 'Scheduled', class: 'badge-low' };
    }
  };

  const getPriorityBadge = (priority) => {
    if (priority === 'High') return 'badge-high';
    if (priority === 'Medium') return 'badge-medium';
    return 'badge-low';
  };

  const filteredScreenings = screenings.filter(screening => {
    const statusInfo = getStatusInfo(screening.next_due_date);
    const statusMatch = filter === 'all' || statusInfo.status === filter;
    const categoryMatch = categoryFilter === 'all' || screening.category === categoryFilter;
    return statusMatch && categoryMatch;
  });

  const categories = [...new Set(screenings.map(s => s.category))];

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-teal-50 via-blue-50 to-white">
        <div className="animate-pulse text-teal-600 text-xl">Loading screenings...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-teal-50 via-blue-50 to-white py-8">
      <div className="container mx-auto px-4 max-w-5xl">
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
          <h1 className="text-3xl font-bold text-gray-800 mb-2">Screening Calendar</h1>
          <p className="text-gray-600">Track and manage your preventive health screenings</p>
        </div>

        {/* Filters */}
        <Card data-testid="filters-card" className="mb-6 glass fade-in">
          <CardContent className="pt-6">
            <div className="flex items-center gap-4 flex-wrap">
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-gray-600" />
                <span className="text-sm font-medium text-gray-700">Filters:</span>
              </div>
              <div className="flex-1 min-w-[200px]">
                <Select value={filter} onValueChange={setFilter}>
                  <SelectTrigger data-testid="status-filter" className="rounded-full">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="overdue">Overdue</SelectItem>
                    <SelectItem value="upcoming">Upcoming</SelectItem>
                    <SelectItem value="scheduled">Scheduled</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex-1 min-w-[200px]">
                <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                  <SelectTrigger data-testid="category-filter" className="rounded-full">
                    <SelectValue placeholder="Category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    {categories.map(cat => (
                      <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Screenings List */}
        {filteredScreenings.length === 0 ? (
          <Card data-testid="no-screenings-card" className="glass text-center py-12">
            <CardContent>
              <Calendar className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-gray-700 mb-2">No screenings found</h3>
              <p className="text-gray-600 mb-4">Complete your health profile to generate personalized recommendations</p>
              <Button
                data-testid="go-to-profile-btn"
                onClick={() => navigate('/profile')}
                className="bg-gradient-to-r from-teal-600 to-blue-600 hover:from-teal-700 hover:to-blue-700 text-white rounded-full"
              >
                Go to Profile
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {filteredScreenings.map((screening, idx) => {
              const statusInfo = getStatusInfo(screening.next_due_date);
              return (
                <Card key={screening.id} data-testid={`screening-card-${idx}`} className="glass card-hover slide-in-right" style={{animationDelay: `${idx * 0.05}s`}}>
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <h3 className="text-lg font-semibold text-gray-800">{screening.test_name}</h3>
                          <span className={`badge ${statusInfo.class}`}>{statusInfo.label}</span>
                          <span className={`badge ${getPriorityBadge(screening.priority)}`}>{screening.priority}</span>
                        </div>
                        <div className="text-sm text-gray-600 space-y-1">
                          <div><span className="font-medium">Category:</span> {screening.category}</div>
                          <div><span className="font-medium">Frequency:</span> {screening.frequency}</div>
                          <div><span className="font-medium">Due Date:</span> {new Date(screening.next_due_date).toLocaleDateString()}</div>
                          <div><span className="font-medium">Guideline:</span> {screening.guideline_source}</div>
                          <div className="mt-2 p-3 bg-blue-50 rounded-lg">
                            <span className="font-medium text-blue-800">Reason:</span>
                            <p className="text-sm text-blue-700 mt-1">{screening.reason}</p>
                          </div>
                        </div>
                      </div>
                      <Button
                        data-testid={`mark-complete-btn-${idx}`}
                        onClick={() => handleMarkComplete(screening.id)}
                        className="bg-teal-600 hover:bg-teal-700 text-white rounded-full whitespace-nowrap"
                        size="sm"
                      >
                        <CheckCircle className="w-4 h-4 mr-1" />
                        Mark Complete
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default ScreeningsCalendar;
