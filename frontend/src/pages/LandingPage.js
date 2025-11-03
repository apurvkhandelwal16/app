import React from 'react';
import { Button } from '@/components/ui/button';
import { Heart, Calendar, TrendingUp, Shield, Activity, Bell } from 'lucide-react';

const EMERGENT_AUTH_URL = process.env.REACT_APP_AUTH_URL || "https://auth.emergentagent.com";
const REDIRECT_URL = window.location.origin + "/dashboard";
const LOGO_URL = process.env.REACT_APP_LOGO_URL || "https://customer-assets.emergentagent.com/job_prevbuddy/artifacts/00mvtvc0_image.png";

function LandingPage() {
  const handleGoogleLogin = () => {
    window.location.href = `${EMERGENT_AUTH_URL}/?redirect=${encodeURIComponent(REDIRECT_URL)}`;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-teal-50 via-blue-50 to-white">
      {/* Hero Section */}
      <div className="container mx-auto px-4 py-16">
        <div className="max-w-5xl mx-auto">
          {/* Header with Logo */}
          <div className="text-center mb-16 fade-in">
            <div className="flex justify-center mb-8">
              <img 
                src={LOGO_URL} 
                alt="LeadTime Healthcare" 
                className="h-32 w-auto"
              />
            </div>
            
            <div className="inline-flex items-center gap-2 mb-6 px-4 py-2 bg-white/70 backdrop-blur-sm rounded-full border border-teal-200">
              <Heart className="w-4 h-4 text-teal-600" />
              <span className="text-sm font-medium text-teal-700">AI-Powered Preventive Health</span>
            </div>
            
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold mb-6 bg-gradient-to-r from-teal-600 via-blue-600 to-cyan-600 bg-clip-text text-transparent leading-tight">
              Your Personalized Health Screening Companion
            </h1>
            
            <p className="text-base sm:text-lg text-gray-600 max-w-2xl mx-auto mb-8">
              Stay ahead of health risks with AI-driven screening recommendations based on international guidelines. Never miss a test, track results, and prioritize preventive care.
            </p>
            
            <Button 
              data-testid="google-login-btn"
              onClick={handleGoogleLogin}
              size="lg"
              className="bg-gradient-to-r from-teal-600 to-blue-600 hover:from-teal-700 hover:to-blue-700 text-white px-8 py-6 text-lg rounded-full shadow-lg hover:shadow-xl"
            >
              <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24">
                <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              Continue with Google
            </Button>
          </div>

          {/* Features Grid */}
          <div className="grid md:grid-cols-3 gap-6 mt-16">
            <div className="glass p-6 rounded-2xl card-hover">
              <div className="w-12 h-12 bg-gradient-to-br from-teal-500 to-teal-600 rounded-xl flex items-center justify-center mb-4">
                <Activity className="w-6 h-6 text-white" />
              </div>
              <h3 className="text-lg font-semibold mb-2 text-gray-800">Comprehensive Risk Profile</h3>
              <p className="text-sm text-gray-600">AI analyzes your age, family history, lifestyle, and conditions to create a complete health profile.</p>
            </div>

            <div className="glass p-6 rounded-2xl card-hover" style={{animationDelay: '0.1s'}}>
              <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center mb-4">
                <Shield className="w-6 h-6 text-white" />
              </div>
              <h3 className="text-lg font-semibold mb-2 text-gray-800">Evidence-Based Guidelines</h3>
              <p className="text-sm text-gray-600">Recommendations based on USPSTF, WHO, and NICE international standards.</p>
            </div>

            <div className="glass p-6 rounded-2xl card-hover" style={{animationDelay: '0.2s'}}>
              <div className="w-12 h-12 bg-gradient-to-br from-cyan-500 to-cyan-600 rounded-xl flex items-center justify-center mb-4">
                <Calendar className="w-6 h-6 text-white" />
              </div>
              <h3 className="text-lg font-semibold mb-2 text-gray-800">Personalized Calendar</h3>
              <p className="text-sm text-gray-600">Automated scheduling for baseline and follow-up tests with priority tracking.</p>
            </div>

            <div className="glass p-6 rounded-2xl card-hover" style={{animationDelay: '0.3s'}}>
              <div className="w-12 h-12 bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-xl flex items-center justify-center mb-4">
                <Bell className="w-6 h-6 text-white" />
              </div>
              <h3 className="text-lg font-semibold mb-2 text-gray-800">Smart Reminders</h3>
              <p className="text-sm text-gray-600">Never miss a screening with intelligent alerts for upcoming and overdue tests.</p>
            </div>

            <div className="glass p-6 rounded-2xl card-hover" style={{animationDelay: '0.4s'}}>
              <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl flex items-center justify-center mb-4">
                <TrendingUp className="w-6 h-6 text-white" />
              </div>
              <h3 className="text-lg font-semibold mb-2 text-gray-800">Result Tracking</h3>
              <p className="text-sm text-gray-600">Track test results over time and get flagged for abnormal findings.</p>
            </div>

            <div className="glass p-6 rounded-2xl card-hover" style={{animationDelay: '0.5s'}}>
              <div className="w-12 h-12 bg-gradient-to-br from-pink-500 to-pink-600 rounded-xl flex items-center justify-center mb-4">
                <Heart className="w-6 h-6 text-white" />
              </div>
              <h3 className="text-lg font-semibold mb-2 text-gray-800">AI Health Insights</h3>
              <p className="text-sm text-gray-600">Get personalized health risk assessments and actionable preventive recommendations.</p>
            </div>
          </div>

          {/* CTA Section */}
          <div className="mt-16 text-center glass p-8 rounded-2xl">
            <h2 className="text-2xl font-bold mb-4 text-gray-800">Take Control of Your Health Today</h2>
            <p className="text-gray-600 mb-6">Join thousands who are staying ahead with proactive health screening.</p>
            <Button 
              data-testid="get-started-btn"
              onClick={handleGoogleLogin}
              size="lg"
              className="bg-gradient-to-r from-teal-600 to-blue-600 hover:from-teal-700 hover:to-blue-700 text-white px-8 py-6 rounded-full shadow-lg"
            >
              Get Started Free
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LandingPage;
