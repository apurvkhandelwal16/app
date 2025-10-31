import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { axiosInstance } from '@/App';
import { toast } from 'sonner';
import { ArrowLeft, Plus, FileText, AlertTriangle, CheckCircle } from 'lucide-react';

function TestResults({ user }) {
  const navigate = useNavigate();
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    test_name: '',
    result_date: new Date().toISOString().split('T')[0],
    result_status: '',
    notes: '',
    is_abnormal: false
  });

  useEffect(() => {
    fetchResults();
  }, []);

  const fetchResults = async () => {
    try {
      const response = await axiosInstance.get('/test-results');
      setResults(response.data);
    } catch (error) {
      console.error('Failed to fetch results:', error);
      toast.error('Failed to load test results');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await axiosInstance.post('/test-results', {
        ...formData,
        result_date: new Date(formData.result_date).toISOString()
      });
      toast.success('Test result added successfully!');
      setDialogOpen(false);
      setFormData({
        test_name: '',
        result_date: new Date().toISOString().split('T')[0],
        result_status: '',
        notes: '',
        is_abnormal: false
      });
      fetchResults();
    } catch (error) {
      toast.error('Failed to add test result');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-teal-50 via-blue-50 to-white">
        <div className="animate-pulse text-teal-600 text-xl">Loading test results...</div>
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
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-800 mb-2">Test Results</h1>
              <p className="text-gray-600">Track and manage your medical test results</p>
            </div>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button
                  data-testid="add-result-btn"
                  className="bg-gradient-to-r from-teal-600 to-blue-600 hover:from-teal-700 hover:to-blue-700 text-white rounded-full"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Add Result
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>Add Test Result</DialogTitle>
                  <DialogDescription>Record a new medical test result</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <Label htmlFor="test_name">Test Name *</Label>
                    <Input
                      data-testid="result-test-name-input"
                      id="test_name"
                      value={formData.test_name}
                      onChange={(e) => setFormData({...formData, test_name: e.target.value})}
                      required
                      placeholder="e.g., Blood Pressure, HbA1c"
                    />
                  </div>
                  <div>
                    <Label htmlFor="result_date">Test Date *</Label>
                    <Input
                      data-testid="result-date-input"
                      id="result_date"
                      type="date"
                      value={formData.result_date}
                      onChange={(e) => setFormData({...formData, result_date: e.target.value})}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="result_status">Result/Value *</Label>
                    <Input
                      data-testid="result-status-input"
                      id="result_status"
                      value={formData.result_status}
                      onChange={(e) => setFormData({...formData, result_status: e.target.value})}
                      required
                      placeholder="e.g., 120/80 mmHg, 5.6%"
                    />
                  </div>
                  <div>
                    <Label htmlFor="notes">Notes</Label>
                    <Textarea
                      data-testid="result-notes-input"
                      id="notes"
                      value={formData.notes}
                      onChange={(e) => setFormData({...formData, notes: e.target.value})}
                      placeholder="Additional notes or observations"
                      rows={3}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      data-testid="result-abnormal-checkbox"
                      id="is_abnormal"
                      type="checkbox"
                      checked={formData.is_abnormal}
                      onChange={(e) => setFormData({...formData, is_abnormal: e.target.checked})}
                      className="w-4 h-4 text-teal-600 rounded"
                    />
                    <Label htmlFor="is_abnormal" className="cursor-pointer">Mark as abnormal</Label>
                  </div>
                  <Button
                    data-testid="submit-result-btn"
                    type="submit"
                    className="w-full bg-teal-600 hover:bg-teal-700 text-white rounded-full"
                  >
                    Save Result
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Results List */}
        {results.length === 0 ? (
          <Card data-testid="no-results-card" className="glass text-center py-12 fade-in">
            <CardContent>
              <FileText className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-gray-700 mb-2">No test results yet</h3>
              <p className="text-gray-600 mb-4">Start tracking your medical test results to monitor your health over time</p>
              <Button
                data-testid="add-first-result-btn"
                onClick={() => setDialogOpen(true)}
                className="bg-gradient-to-r from-teal-600 to-blue-600 hover:from-teal-700 hover:to-blue-700 text-white rounded-full"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Your First Result
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {results.map((result, idx) => (
              <Card key={result.id} data-testid={`result-card-${idx}`} className={`glass card-hover slide-in-right ${
                result.is_abnormal ? 'border-2 border-red-300 bg-red-50/50' : ''
              }`} style={{animationDelay: `${idx * 0.05}s`}}>
                <CardContent className="p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-lg font-semibold text-gray-800">{result.test_name}</h3>
                        {result.is_abnormal ? (
                          <span className="badge badge-overdue flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            Abnormal
                          </span>
                        ) : (
                          <span className="badge badge-completed flex items-center gap-1">
                            <CheckCircle className="w-3 h-3" />
                            Normal
                          </span>
                        )}
                      </div>
                      <div className="text-sm text-gray-600 space-y-1">
                        <div><span className="font-medium">Test Date:</span> {new Date(result.result_date).toLocaleDateString()}</div>
                        <div><span className="font-medium">Result:</span> {result.result_status}</div>
                        {result.notes && (
                          <div className="mt-2 p-3 bg-gray-50 rounded-lg">
                            <span className="font-medium text-gray-700">Notes:</span>
                            <p className="text-sm text-gray-600 mt-1">{result.notes}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default TestResults;
