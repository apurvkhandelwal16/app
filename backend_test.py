#!/usr/bin/env python3

import requests
import sys
import json
from datetime import datetime, timezone, timedelta
import subprocess
import time

class HealthScreeningAPITester:
    def __init__(self, base_url="https://prevbuddy.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.session_token = None
        self.user_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.failed_tests = []

    def log(self, message):
        """Log test messages with timestamp"""
        print(f"[{datetime.now().strftime('%H:%M:%S')}] {message}")

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        
        if self.session_token:
            test_headers['Authorization'] = f'Bearer {self.session_token}'
        
        if headers:
            test_headers.update(headers)

        self.tests_run += 1
        self.log(f"🔍 Testing {name}...")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers, timeout=30)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers, timeout=30)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=test_headers, timeout=30)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                self.log(f"✅ {name} - Status: {response.status_code}")
                try:
                    return True, response.json() if response.text else {}
                except:
                    return True, {}
            else:
                self.log(f"❌ {name} - Expected {expected_status}, got {response.status_code}")
                self.log(f"   Response: {response.text[:200]}")
                self.failed_tests.append({
                    "test": name,
                    "endpoint": endpoint,
                    "expected": expected_status,
                    "actual": response.status_code,
                    "response": response.text[:200]
                })
                return False, {}

        except Exception as e:
            self.log(f"❌ {name} - Error: {str(e)}")
            self.failed_tests.append({
                "test": name,
                "endpoint": endpoint,
                "error": str(e)
            })
            return False, {}

    def create_test_user_session(self):
        """Create test user and session in MongoDB"""
        self.log("🔧 Creating test user and session...")
        
        timestamp = int(time.time())
        self.user_id = f"test-user-{timestamp}"
        self.session_token = f"test_session_{timestamp}"
        
        mongo_script = f"""
use('health_screening_db');
var userId = '{self.user_id}';
var sessionToken = '{self.session_token}';
var email = 'test.user.{timestamp}@example.com';

// Insert user
db.users.insertOne({{
  id: userId,
  email: email,
  name: 'Test User {timestamp}',
  picture: 'https://via.placeholder.com/150',
  created_at: new Date().toISOString()
}});

// Insert session
db.user_sessions.insertOne({{
  user_id: userId,
  session_token: sessionToken,
  expires_at: new Date(Date.now() + 7*24*60*60*1000).toISOString(),
  created_at: new Date().toISOString()
}});

print('User and session created successfully');
"""
        
        try:
            result = subprocess.run(
                ['mongosh', '--eval', mongo_script],
                capture_output=True,
                text=True,
                timeout=30
            )
            
            if result.returncode == 0:
                self.log(f"✅ Test user created - ID: {self.user_id}")
                self.log(f"✅ Session token: {self.session_token}")
                return True
            else:
                self.log(f"❌ Failed to create test user: {result.stderr}")
                return False
                
        except Exception as e:
            self.log(f"❌ MongoDB setup error: {str(e)}")
            return False

    def test_auth_endpoints(self):
        """Test authentication endpoints"""
        self.log("\n📋 Testing Authentication Endpoints...")
        
        # Test /auth/me with valid session
        success, user_data = self.run_test(
            "Get Current User",
            "GET",
            "auth/me",
            200
        )
        
        if success and user_data:
            self.log(f"   User: {user_data.get('name', 'Unknown')}")
            self.log(f"   Email: {user_data.get('email', 'Unknown')}")
        
        # Don't logout yet - we need the session for other tests
        return success
    
    def test_logout(self):
        """Test logout functionality"""
        self.log("\n📋 Testing Logout...")
        
        # Test logout
        success, _ = self.run_test(
            "Logout",
            "POST",
            "auth/logout",
            200
        )
        
        # Test that we're actually logged out
        self.run_test(
            "Verify Logout (Should Fail)",
            "GET",
            "auth/me",
            401
        )
        
        return success

    def test_health_profile_endpoints(self):
        """Test health profile endpoints"""
        self.log("\n📋 Testing Health Profile Endpoints...")
        
        # Test get profile (should be empty initially)
        self.run_test(
            "Get Health Profile (Empty)",
            "GET",
            "health-profile",
            200
        )
        
        # Test create profile
        profile_data = {
            "age": 35,
            "gender": "male",
            "family_history": ["Diabetes", "Heart Disease"],
            "comorbidities": ["Hypertension"],
            "lifestyle_factors": {
                "smoking": "never",
                "alcohol": "moderate",
                "exercise": "moderate",
                "diet": "mixed"
            },
            "medications": ["Lisinopril"]
        }
        
        success, created_profile = self.run_test(
            "Create Health Profile",
            "POST",
            "health-profile",
            200,
            data=profile_data
        )
        
        if success:
            self.log(f"   Profile ID: {created_profile.get('id', 'Unknown')}")
        
        # Test get profile (should return data now)
        success, profile = self.run_test(
            "Get Health Profile (With Data)",
            "GET",
            "health-profile",
            200
        )
        
        if success and profile:
            self.log(f"   Age: {profile.get('age')}, Gender: {profile.get('gender')}")
        
        return success

    def test_ai_analysis(self):
        """Test AI risk analysis"""
        self.log("\n📋 Testing AI Risk Analysis...")
        
        # This might take longer due to GPT-5 API call
        self.log("   Note: This test may take 10-30 seconds due to AI processing...")
        
        success, analysis = self.run_test(
            "AI Risk Analysis",
            "POST",
            "health-profile/analyze",
            200
        )
        
        if success and analysis:
            analysis_text = analysis.get('analysis', '')
            self.log(f"   Analysis length: {len(analysis_text)} characters")
            if analysis_text:
                # Show first 100 characters of analysis
                preview = analysis_text[:100] + "..." if len(analysis_text) > 100 else analysis_text
                self.log(f"   Preview: {preview}")
        
        return success

    def test_screening_endpoints(self):
        """Test screening recommendation endpoints"""
        self.log("\n📋 Testing Screening Endpoints...")
        
        # Test generate screening plan
        self.log("   Note: This test may take 10-30 seconds due to AI processing...")
        
        success, screening_plan = self.run_test(
            "Generate Screening Plan",
            "POST",
            "screenings/generate",
            200
        )
        
        if success and screening_plan:
            count = screening_plan.get('screenings_count', 0)
            self.log(f"   Generated {count} screening recommendations")
        
        # Test get screenings
        success, screenings = self.run_test(
            "Get Screenings",
            "GET",
            "screenings",
            200
        )
        
        screening_id = None
        if success and screenings and len(screenings) > 0:
            self.log(f"   Retrieved {len(screenings)} screenings")
            screening_id = screenings[0].get('id')
            self.log(f"   First screening: {screenings[0].get('test_name')}")
        
        # Test screening alerts
        success, alerts = self.run_test(
            "Get Screening Alerts",
            "GET",
            "screenings/alerts",
            200
        )
        
        if success and alerts:
            overdue = alerts.get('overdue_count', 0)
            upcoming = alerts.get('upcoming_count', 0)
            self.log(f"   Alerts - Overdue: {overdue}, Upcoming: {upcoming}")
        
        # Test mark screening complete (if we have a screening)
        if screening_id:
            success, complete_result = self.run_test(
                "Mark Screening Complete",
                "PUT",
                f"screenings/{screening_id}/complete",
                200
            )
            
            if success and complete_result:
                next_due = complete_result.get('next_due_date', 'Unknown')
                self.log(f"   Next due date: {next_due}")
        
        return success

    def test_test_results_endpoints(self):
        """Test test results endpoints"""
        self.log("\n📋 Testing Test Results Endpoints...")
        
        # Test get results (should be empty initially)
        self.run_test(
            "Get Test Results (Empty)",
            "GET",
            "test-results",
            200
        )
        
        # Test create test result
        result_data = {
            "test_name": "Blood Pressure",
            "result_date": datetime.now(timezone.utc).isoformat(),
            "result_status": "120/80 mmHg",
            "notes": "Normal reading",
            "is_abnormal": False
        }
        
        success, created_result = self.run_test(
            "Create Test Result",
            "POST",
            "test-results",
            200,
            data=result_data
        )
        
        if success and created_result:
            self.log(f"   Result ID: {created_result.get('id', 'Unknown')}")
            self.log(f"   Test: {created_result.get('test_name')}")
        
        # Test get results (should have data now)
        success, results = self.run_test(
            "Get Test Results (With Data)",
            "GET",
            "test-results",
            200
        )
        
        if success and results:
            self.log(f"   Retrieved {len(results)} test results")
        
        return success

    def cleanup_test_data(self):
        """Clean up test data from MongoDB"""
        self.log("\n🧹 Cleaning up test data...")
        
        if not self.user_id:
            return
        
        cleanup_script = f"""
use('health_screening_db');
var userId = '{self.user_id}';

// Delete user data
db.users.deleteOne({{id: userId}});
db.user_sessions.deleteMany({{user_id: userId}});
db.health_profiles.deleteMany({{user_id: userId}});
db.screening_recommendations.deleteMany({{user_id: userId}});
db.test_results.deleteMany({{user_id: userId}});

print('Test data cleaned up');
"""
        
        try:
            subprocess.run(
                ['mongosh', '--eval', cleanup_script],
                capture_output=True,
                text=True,
                timeout=30
            )
            self.log("✅ Test data cleaned up")
        except Exception as e:
            self.log(f"⚠️  Cleanup warning: {str(e)}")

    def run_all_tests(self):
        """Run all API tests"""
        self.log("🚀 Starting Health Screening API Tests")
        self.log(f"   Backend URL: {self.api_url}")
        
        # Setup test environment
        if not self.create_test_user_session():
            self.log("❌ Failed to create test environment")
            return 1
        
        try:
            # Run test suites
            auth_success = self.test_auth_endpoints()
            profile_success = self.test_health_profile_endpoints()
            
            # Only run AI tests if profile creation succeeded
            ai_success = True
            screening_success = True
            
            if profile_success:
                ai_success = self.test_ai_analysis()
                screening_success = self.test_screening_endpoints()
            else:
                self.log("⚠️  Skipping AI and screening tests due to profile creation failure")
            
            results_success = self.test_test_results_endpoints()
            
            # Test logout at the end
            logout_success = self.test_logout()
            
            # Print summary
            self.log(f"\n📊 Test Summary:")
            self.log(f"   Tests run: {self.tests_run}")
            self.log(f"   Tests passed: {self.tests_passed}")
            self.log(f"   Success rate: {(self.tests_passed/self.tests_run*100):.1f}%")
            
            if self.failed_tests:
                self.log(f"\n❌ Failed Tests:")
                for test in self.failed_tests:
                    error_msg = test.get('error', f"Status {test.get('actual')} (expected {test.get('expected')})")
                    self.log(f"   - {test['test']}: {error_msg}") 
            
            # Determine overall success
            critical_success = auth_success and profile_success and results_success and logout_success
            
            if critical_success:
                self.log("\n✅ All critical API endpoints working!")
                if not (ai_success and screening_success):
                    self.log("⚠️  Some AI features may need attention")
                return 0
            else:
                self.log("\n❌ Critical API failures detected")
                return 1
                
        finally:
            # Always cleanup
            self.cleanup_test_data()

def main():
    tester = HealthScreeningAPITester()
    return tester.run_all_tests()

if __name__ == "__main__":
    sys.exit(main())