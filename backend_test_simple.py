#!/usr/bin/env python3

import requests
import sys
import json
from datetime import datetime, timezone, timedelta
import subprocess
import time

class SimpleHealthAPITester:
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

    def run_test(self, name, method, endpoint, expected_status, data=None, timeout=10):
        """Run a single API test with shorter timeout"""
        url = f"{self.api_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        if self.session_token:
            headers['Authorization'] = f'Bearer {self.session_token}'

        self.tests_run += 1
        self.log(f"🔍 Testing {name}...")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=timeout)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=timeout)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers, timeout=timeout)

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
                timeout=15
            )
            
            if result.returncode == 0:
                self.log(f"✅ Test user created - ID: {self.user_id}")
                return True
            else:
                self.log(f"❌ Failed to create test user: {result.stderr}")
                return False
                
        except Exception as e:
            self.log(f"❌ MongoDB setup error: {str(e)}")
            return False

    def test_core_functionality(self):
        """Test core API functionality without AI features"""
        self.log("\n📋 Testing Core API Functionality...")
        
        # Test authentication
        success, user_data = self.run_test(
            "Get Current User",
            "GET",
            "auth/me",
            200
        )
        
        if success and user_data:
            self.log(f"   User: {user_data.get('name', 'Unknown')}")
        
        # Test health profile endpoints
        self.run_test(
            "Get Health Profile (Empty)",
            "GET",
            "health-profile",
            200
        )
        
        # Create health profile
        profile_data = {
            "age": 35,
            "gender": "male",
            "family_history": ["Diabetes"],
            "comorbidities": ["Hypertension"],
            "lifestyle_factors": {
                "smoking": "never",
                "alcohol": "moderate",
                "exercise": "moderate",
                "diet": "mixed"
            },
            "medications": ["Lisinopril"]
        }
        
        profile_success, created_profile = self.run_test(
            "Create Health Profile",
            "POST",
            "health-profile",
            200,
            data=profile_data
        )
        
        if profile_success:
            self.log(f"   Profile created for age {created_profile.get('age')}")
        
        # Test get profile with data
        self.run_test(
            "Get Health Profile (With Data)",
            "GET",
            "health-profile",
            200
        )
        
        # Test test results
        self.run_test(
            "Get Test Results (Empty)",
            "GET",
            "test-results",
            200
        )
        
        # Create test result
        result_data = {
            "test_name": "Blood Pressure",
            "result_date": datetime.now(timezone.utc).isoformat(),
            "result_status": "120/80 mmHg",
            "notes": "Normal reading",
            "is_abnormal": False
        }
        
        result_success, created_result = self.run_test(
            "Create Test Result",
            "POST",
            "test-results",
            200,
            data=result_data
        )
        
        if result_success:
            self.log(f"   Test result created: {created_result.get('test_name')}")
        
        # Get test results with data
        self.run_test(
            "Get Test Results (With Data)",
            "GET",
            "test-results",
            200
        )
        
        # Test screenings endpoints (without generation)
        self.run_test(
            "Get Screenings",
            "GET",
            "screenings",
            200
        )
        
        self.run_test(
            "Get Screening Alerts",
            "GET",
            "screenings/alerts",
            200
        )
        
        # Test logout
        self.run_test(
            "Logout",
            "POST",
            "auth/logout",
            200
        )
        
        return success and profile_success and result_success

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
                timeout=15
            )
            self.log("✅ Test data cleaned up")
        except Exception as e:
            self.log(f"⚠️  Cleanup warning: {str(e)}")

    def run_all_tests(self):
        """Run all core API tests"""
        self.log("🚀 Starting Health Screening Core API Tests")
        self.log(f"   Backend URL: {self.api_url}")
        
        # Setup test environment
        if not self.create_test_user_session():
            self.log("❌ Failed to create test environment")
            return 1
        
        try:
            # Run core functionality tests
            core_success = self.test_core_functionality()
            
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
            
            if core_success and self.tests_passed >= 8:  # Expect at least 8 core tests to pass
                self.log("\n✅ Core API functionality working!")
                return 0
            else:
                self.log("\n❌ Core API failures detected")
                return 1
                
        finally:
            # Always cleanup
            self.cleanup_test_data()

def main():
    tester = SimpleHealthAPITester()
    return tester.run_all_tests()

if __name__ == "__main__":
    sys.exit(main())