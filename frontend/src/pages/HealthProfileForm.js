import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { axiosInstance } from '@/App';
import { toast } from 'sonner';
import { ArrowLeft, Save, TrendingUp, Loader2 } from 'lucide-react';

// Common conditions for checkboxes
const COMMON_CONDITIONS = [
  { value: 'Hypertension', label: 'Hypertension (High Blood Pressure)' },
  { value: 'Type 2 Diabetes', label: 'Type 2 Diabetes' },
  { value: 'Type 1 Diabetes', label: 'Type 1 Diabetes' },
  { value: 'Coronary Artery Disease', label: 'Coronary Artery Disease (CAD)' },
  { value: 'Heart Disease', label: 'Heart Disease' },
  { value: 'Stroke', label: 'Stroke' },
  { value: 'Hypothyroidism', label: 'Hypothyroidism' },
  { value: 'Hyperthyroidism', label: 'Hyperthyroidism' },
  { value: 'Asthma', label: 'Asthma' },
  { value: 'COPD', label: 'COPD (Chronic Obstructive Pulmonary Disease)' },
  { value: 'Kidney Disease', label: 'Kidney Disease' },
  { value: 'Liver Disease', label: 'Liver Disease' },
  { value: 'Osteoporosis', label: 'Osteoporosis' },
  { value: 'Arthritis', label: 'Arthritis' },
  { value: 'Depression', label: 'Depression' },
  { value: 'Anxiety', label: 'Anxiety Disorder' }
];

const CANCER_TYPES = [
  { value: 'Breast Cancer', label: 'Breast Cancer' },
  { value: 'Prostate Cancer', label: 'Prostate Cancer' },
  { value: 'Colon Cancer', label: 'Colon/Colorectal Cancer' },
  { value: 'Lung Cancer', label: 'Lung Cancer' },
  { value: 'Skin Cancer', label: 'Skin Cancer (Melanoma)' },
  { value: 'Ovarian Cancer', label: 'Ovarian Cancer' },
  { value: 'Pancreatic Cancer', label: 'Pancreatic Cancer' },
  { value: 'Stomach Cancer', label: 'Stomach Cancer' },
  { value: 'Leukemia', label: 'Leukemia' },
  { value: 'Lymphoma', label: 'Lymphoma' }
];

function HealthProfileForm({ user }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [formData, setFormData] = useState({
    age: '',
    gender: '',
    family_history: [],
    comorbidities: [],
    lifestyle_factors: {
      smoking: 'never',
      alcohol: 'none',
      exercise: 'sedentary',
      diet: 'mixed'
    },
    medications: []
  });
  const [customFamilyHistory, setCustomFamilyHistory] = useState('');
  const [customComorbidities, setCustomComorbidities] = useState('');

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const response = await axiosInstance.get('/health-profile');
      if (response.data) {
        setFormData({
          age: response.data.age || '',
          gender: response.data.gender || '',
          family_history: response.data.family_history || [],
          comorbidities: response.data.comorbidities || [],
          lifestyle_factors: response.data.lifestyle_factors || formData.lifestyle_factors,
          medications: response.data.medications || []
        });
        
        // Extract custom conditions not in predefined lists
        const allConditions = [...COMMON_CONDITIONS.map(c => c.value), ...CANCER_TYPES.map(c => c.value)];
        const customFamily = (response.data.family_history || []).filter(item => !allConditions.includes(item));
        const customComorbid = (response.data.comorbidities || []).filter(item => !allConditions.includes(item));
        
        setCustomFamilyHistory(customFamily.join(', '));
        setCustomComorbidities(customComorbid.join(', '));
      }
    } catch (error) {
      console.error('Failed to fetch profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCheckboxChange = (field, value, checked) => {
    setFormData(prev => {
      const currentList = prev[field];
      if (checked) {
        return { ...prev, [field]: [...currentList, value] };
      } else {
        return { ...prev, [field]: currentList.filter(item => item !== value) };
      }
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      // Merge checkbox selections with custom entries
      const customFamilyList = customFamilyHistory
        .split(',')
        .map(item => item.trim())
        .filter(item => item);
      const customComorbidList = customComorbidities
        .split(',')
        .map(item => item.trim())
        .filter(item => item);
      
      const submitData = {
        ...formData,
        family_history: [...formData.family_history, ...customFamilyList],
        comorbidities: [...formData.comorbidities, ...customComorbidList]
      };
      
      await axiosInstance.post('/health-profile', submitData);
      toast.success('Health profile saved successfully!');
      
      // Generate screening plan if not already done
      try {
        await axiosInstance.post('/screenings/generate');
        toast.success('Personalized screening plan generated!');
      } catch (error) {
        console.error('Failed to generate screening plan:', error);
      }
      
      setTimeout(() => navigate('/dashboard'), 1000);
    } catch (error) {
      toast.error('Failed to save profile');
    } finally {
      setSaving(false);
    }
  };

  const handleAnalyzeRisk = async () => {
    if (!formData.age || !formData.gender) {
      toast.error('Please fill in age and gender first');
      return;
    }
    
    setAnalyzing(true);
    try {
      const response = await axiosInstance.post('/health-profile/analyze');
      setAnalysis(response.data.analysis);
      toast.success('Risk analysis complete!');
    } catch (error) {
      toast.error('Failed to analyze risk');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleArrayInput = (field, value) => {
    const items = value.split(',').map(item => item.trim()).filter(item => item);
    setFormData(prev => ({ ...prev, [field]: items }));
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-teal-50 via-blue-50 to-white">
        <div className="animate-pulse text-teal-600 text-xl">Loading profile...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-teal-50 via-blue-50 to-white py-8">
      <div className="container mx-auto px-4 max-w-3xl">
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
          <h1 className="text-3xl font-bold text-gray-800 mb-2">Health Profile</h1>
          <p className="text-gray-600">Complete your profile for personalized screening recommendations</p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit}>
          <Card data-testid="profile-form" className="mb-6 glass fade-in">
            <CardHeader>
              <CardTitle>Personal Information</CardTitle>
              <CardDescription>Basic demographic and health information</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Age and Gender */}
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="age">Age *</Label>
                  <Input
                    data-testid="age-input"
                    id="age"
                    type="number"
                    value={formData.age}
                    onChange={(e) => setFormData({...formData, age: parseInt(e.target.value)})}
                    required
                    min="1"
                    max="120"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="gender">Gender *</Label>
                  <Select value={formData.gender} onValueChange={(value) => setFormData({...formData, gender: value})} required>
                    <SelectTrigger data-testid="gender-select" id="gender" className="mt-1">
                      <SelectValue placeholder="Select gender" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="male">Male</SelectItem>
                      <SelectItem value="female">Female</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Family History */}
              <div>
                <Label className="text-base font-semibold mb-3 block">Family History</Label>
                <p className="text-sm text-gray-600 mb-4">Select conditions that run in your family</p>
                
                {/* Common Conditions */}
                <div className="space-y-4 mb-4">
                  <div>
                    <Label className="text-sm font-medium text-gray-700 mb-2 block">Common Chronic Conditions</Label>
                    <div className="grid sm:grid-cols-2 gap-3 p-4 bg-gray-50 rounded-lg">
                      {COMMON_CONDITIONS.map((condition) => (
                        <div key={condition.value} className="flex items-center space-x-2">
                          <Checkbox
                            id={`family-${condition.value}`}
                            checked={formData.family_history.includes(condition.value)}
                            onCheckedChange={(checked) => handleCheckboxChange('family_history', condition.value, checked)}
                          />
                          <label
                            htmlFor={`family-${condition.value}`}
                            className="text-sm cursor-pointer leading-tight"
                          >
                            {condition.label}
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>
                  
                  {/* Cancer Types */}
                  <div>
                    <Label className="text-sm font-medium text-gray-700 mb-2 block">Cancer History</Label>
                    <div className="grid sm:grid-cols-2 gap-3 p-4 bg-gray-50 rounded-lg">
                      {CANCER_TYPES.map((cancer) => (
                        <div key={cancer.value} className="flex items-center space-x-2">
                          <Checkbox
                            id={`family-cancer-${cancer.value}`}
                            checked={formData.family_history.includes(cancer.value)}
                            onCheckedChange={(checked) => handleCheckboxChange('family_history', cancer.value, checked)}
                          />
                          <label
                            htmlFor={`family-cancer-${cancer.value}`}
                            className="text-sm cursor-pointer leading-tight"
                          >
                            {cancer.label}
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                
                {/* Custom Entry */}
                <div>
                  <Label htmlFor="custom_family_history" className="text-sm font-medium text-gray-700">Other conditions (not listed above)</Label>
                  <Input
                    data-testid="family-history-input"
                    id="custom_family_history"
                    placeholder="Enter other conditions separated by commas"
                    value={customFamilyHistory}
                    onChange={(e) => setCustomFamilyHistory(e.target.value)}
                    className="mt-1"
                  />
                </div>
              </div>

              {/* Comorbidities */}
              <div>
                <Label className="text-base font-semibold mb-3 block">Existing Medical Conditions</Label>
                <p className="text-sm text-gray-600 mb-4">Select conditions you currently have</p>
                
                {/* Common Conditions */}
                <div className="space-y-4 mb-4">
                  <div>
                    <Label className="text-sm font-medium text-gray-700 mb-2 block">Common Chronic Conditions</Label>
                    <div className="grid sm:grid-cols-2 gap-3 p-4 bg-blue-50 rounded-lg">
                      {COMMON_CONDITIONS.map((condition) => (
                        <div key={condition.value} className="flex items-center space-x-2">
                          <Checkbox
                            id={`comorbid-${condition.value}`}
                            checked={formData.comorbidities.includes(condition.value)}
                            onCheckedChange={(checked) => handleCheckboxChange('comorbidities', condition.value, checked)}
                          />
                          <label
                            htmlFor={`comorbid-${condition.value}`}
                            className="text-sm cursor-pointer leading-tight"
                          >
                            {condition.label}
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>
                  
                  {/* Cancer Types */}
                  <div>
                    <Label className="text-sm font-medium text-gray-700 mb-2 block">Cancer Diagnosis</Label>
                    <div className="grid sm:grid-cols-2 gap-3 p-4 bg-blue-50 rounded-lg">
                      {CANCER_TYPES.map((cancer) => (
                        <div key={cancer.value} className="flex items-center space-x-2">
                          <Checkbox
                            id={`comorbid-cancer-${cancer.value}`}
                            checked={formData.comorbidities.includes(cancer.value)}
                            onCheckedChange={(checked) => handleCheckboxChange('comorbidities', cancer.value, checked)}
                          />
                          <label
                            htmlFor={`comorbid-cancer-${cancer.value}`}
                            className="text-sm cursor-pointer leading-tight"
                          >
                            {cancer.label}
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                
                {/* Custom Entry */}
                <div>
                  <Label htmlFor="custom_comorbidities" className="text-sm font-medium text-gray-700">Other conditions (not listed above)</Label>
                  <Input
                    data-testid="comorbidities-input"
                    id="custom_comorbidities"
                    placeholder="Enter other conditions separated by commas"
                    value={customComorbidities}
                    onChange={(e) => setCustomComorbidities(e.target.value)}
                    className="mt-1"
                  />
                </div>
              </div>

              {/* Medications */}
              <div>
                <Label htmlFor="medications">Current Medications</Label>
                <Textarea
                  data-testid="medications-input"
                  id="medications"
                  placeholder="Enter medications separated by commas (e.g., Metformin, Lisinopril)"
                  value={formData.medications.join(', ')}
                  onChange={(e) => handleArrayInput('medications', e.target.value)}
                  className="mt-1"
                  rows={3}
                />
              </div>
            </CardContent>
          </Card>

          {/* Lifestyle Factors */}
          <Card data-testid="lifestyle-form" className="mb-6 glass slide-in-right">
            <CardHeader>
              <CardTitle>Lifestyle Factors</CardTitle>
              <CardDescription>Information about your daily habits</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="smoking">Smoking Status</Label>
                  <Select 
                    value={formData.lifestyle_factors.smoking} 
                    onValueChange={(value) => setFormData({...formData, lifestyle_factors: {...formData.lifestyle_factors, smoking: value}})}
                  >
                    <SelectTrigger data-testid="smoking-select" id="smoking" className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="never">Never</SelectItem>
                      <SelectItem value="former">Former</SelectItem>
                      <SelectItem value="current">Current</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="alcohol">Alcohol Consumption</Label>
                  <Select 
                    value={formData.lifestyle_factors.alcohol} 
                    onValueChange={(value) => setFormData({...formData, lifestyle_factors: {...formData.lifestyle_factors, alcohol: value}})}
                  >
                    <SelectTrigger data-testid="alcohol-select" id="alcohol" className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      <SelectItem value="occasional">Occasional</SelectItem>
                      <SelectItem value="moderate">Moderate</SelectItem>
                      <SelectItem value="heavy">Heavy</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="exercise">Exercise Level</Label>
                  <Select 
                    value={formData.lifestyle_factors.exercise} 
                    onValueChange={(value) => setFormData({...formData, lifestyle_factors: {...formData.lifestyle_factors, exercise: value}})}
                  >
                    <SelectTrigger data-testid="exercise-select" id="exercise" className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="sedentary">Sedentary</SelectItem>
                      <SelectItem value="light">Light</SelectItem>
                      <SelectItem value="moderate">Moderate</SelectItem>
                      <SelectItem value="active">Active</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="diet">Diet Type</Label>
                  <Select 
                    value={formData.lifestyle_factors.diet} 
                    onValueChange={(value) => setFormData({...formData, lifestyle_factors: {...formData.lifestyle_factors, diet: value}})}
                  >
                    <SelectTrigger data-testid="diet-select" id="diet" className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mixed">Mixed</SelectItem>
                      <SelectItem value="vegetarian">Vegetarian</SelectItem>
                      <SelectItem value="vegan">Vegan</SelectItem>
                      <SelectItem value="mediterranean">Mediterranean</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Action Buttons */}
          <div className="flex gap-4 mb-6">
            <Button
              data-testid="save-profile-btn"
              type="submit"
              disabled={saving}
              className="flex-1 bg-gradient-to-r from-teal-600 to-blue-600 hover:from-teal-700 hover:to-blue-700 text-white rounded-full"
            >
              {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
              {saving ? 'Saving...' : 'Save Profile'}
            </Button>
            <Button
              data-testid="analyze-risk-btn"
              type="button"
              onClick={handleAnalyzeRisk}
              disabled={analyzing}
              variant="outline"
              className="flex-1 rounded-full border-teal-600 text-teal-600 hover:bg-teal-50"
            >
              {analyzing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <TrendingUp className="w-4 h-4 mr-2" />}
              {analyzing ? 'Analyzing...' : 'Analyze Risk'}
            </Button>
          </div>
        </form>

        {/* Risk Analysis Result */}
        {analysis && (
          <Card data-testid="risk-analysis-result" className="glass border-2 border-teal-200 fade-in">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-teal-700">
                <TrendingUp className="w-5 h-5" />
                AI Risk Analysis
              </CardTitle>
              <CardDescription>Personalized health risk assessment</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="prose prose-sm max-w-none text-gray-700 whitespace-pre-line">
                {analysis}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

export default HealthProfileForm;
