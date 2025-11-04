from fastapi import FastAPI, APIRouter, HTTPException, Cookie, Response, Request
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
import aiohttp
from emergentintegrations.llm.chat import LlmChat, UserMessage


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Emergent LLM Key
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY')

# Auth URLs
EMERGENT_SESSION_URL = os.environ.get('EMERGENT_SESSION_URL', 'https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data')

# Admin emails
ADMIN_EMAILS = set(email.strip() for email in os.environ.get('ADMIN_EMAILS', '').split(',') if email.strip())


# ============= MODELS =============
class User(BaseModel):
    model_config = ConfigDict(extra="ignore", populate_by_name=True)
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: str
    name: str
    picture: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class UserSession(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    user_id: str
    session_token: str
    expires_at: datetime
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class SessionCreate(BaseModel):
    session_id: str


class HealthProfile(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    age: int
    gender: str
    family_history: List[str] = Field(default_factory=list)
    comorbidities: List[str] = Field(default_factory=list)
    lifestyle_factors: Dict[str, Any] = Field(default_factory=dict)
    medications: List[str] = Field(default_factory=list)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class HealthProfileCreate(BaseModel):
    age: int
    gender: str
    family_history: List[str]
    comorbidities: List[str]
    lifestyle_factors: Dict[str, Any]
    medications: List[str]


class ScreeningRecommendation(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    test_name: str
    category: str
    frequency: str
    next_due_date: datetime
    priority: str
    guideline_source: str
    reason: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class TestResult(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    test_name: str
    result_date: datetime
    result_status: str
    notes: Optional[str] = None
    is_abnormal: bool = False
    file_url: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class TestResultCreate(BaseModel):
    test_name: str
    result_date: datetime
    result_status: str
    notes: Optional[str] = None
    is_abnormal: bool = False


# ============= BASIC ROUTES =============
@api_router.get("/")
async def root():
    return {"message": "HealthScreen API - Personalized Preventive Health & Screening Companion"}


# ============= AUTH HELPERS =============
async def get_current_user(request: Request, session_token: Optional[str] = Cookie(None)) -> Optional[User]:
    """Get current user from session token (cookie or header)"""
    # Try cookie first
    token = session_token
    
    # Fallback to Authorization header
    if not token:
        auth_header = request.headers.get('Authorization')
        if auth_header and auth_header.startswith('Bearer '):
            token = auth_header.replace('Bearer ', '')
    
    if not token:
        return None
    
    # Find session
    session = await db.user_sessions.find_one({
        "session_token": token,
        "expires_at": {"$gt": datetime.now(timezone.utc).isoformat()}
    })
    
    if not session:
        return None
    
    # Find user
    user_doc = await db.users.find_one({"id": session["user_id"]}, {"_id": 0})
    if not user_doc:
        return None
    
    # Convert ISO string back to datetime
    if isinstance(user_doc['created_at'], str):
        user_doc['created_at'] = datetime.fromisoformat(user_doc['created_at'])
    
    return User(**user_doc)


async def is_admin(user: User) -> bool:
    """Check if user is admin (email whitelist OR is_admin flag in database)"""
    if not user:
        return False
    
    # Check email whitelist
    if user.email in ADMIN_EMAILS:
        return True
    
    # Check database flag
    user_doc = await db.users.find_one({"id": user.id}, {"_id": 0, "is_admin": 1})
    if user_doc and user_doc.get('is_admin', False):
        return True
    
    return False


# ============= AUTH ROUTES =============
@api_router.post("/auth/session")
async def create_session(session_create: SessionCreate, response: Response):
    """Exchange session_id for session_token and user data"""
    async with aiohttp.ClientSession() as http_session:
        try:
            logging.info(f"Attempting to validate session_id with Emergent: {session_create.session_id[:20]}...")
            async with http_session.get(
                EMERGENT_SESSION_URL,
                headers={"X-Session-ID": session_create.session_id}
            ) as resp:
                logging.info(f"Emergent session validation response status: {resp.status}")
                
                if resp.status != 200:
                    error_text = await resp.text()
                    logging.error(f"Session validation failed with status {resp.status}: {error_text}")
                    raise HTTPException(status_code=401, detail="Invalid session ID")
                
                data = await resp.json()
                logging.info(f"Session validation successful for user: {data.get('email', 'unknown')}")
                
                # Check if user exists
                existing_user = await db.users.find_one({"email": data["email"]}, {"_id": 0})
                
                if not existing_user:
                    # Create new user
                    user = User(
                        email=data["email"],
                        name=data["name"],
                        picture=data.get("picture")
                    )
                    user_dict = user.model_dump()
                    user_dict['created_at'] = user_dict['created_at'].isoformat()
                    await db.users.insert_one(user_dict)
                else:
                    # Convert existing user
                    if isinstance(existing_user['created_at'], str):
                        existing_user['created_at'] = datetime.fromisoformat(existing_user['created_at'])
                    user = User(**existing_user)
                
                # Create session
                session = UserSession(
                    user_id=user.id,
                    session_token=data["session_token"],
                    expires_at=datetime.now(timezone.utc) + timedelta(days=7)
                )
                
                session_dict = session.model_dump()
                session_dict['expires_at'] = session_dict['expires_at'].isoformat()
                session_dict['created_at'] = session_dict['created_at'].isoformat()
                await db.user_sessions.insert_one(session_dict)
                
                # Set cookie
                response.set_cookie(
                    key="session_token",
                    value=session.session_token,
                    httponly=True,
                    secure=True,
                    samesite="none",
                    path="/",
                    max_age=7*24*60*60
                )
                
                return {
                    "user": user.model_dump(),
                    "session_token": session.session_token
                }
        except Exception as e:
            logging.error(f"Session creation error: {e}")
            raise HTTPException(status_code=500, detail="Session creation failed")


@api_router.get("/auth/me")
async def get_me(request: Request, session_token: Optional[str] = Cookie(None)):
    """Get current user info"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Add is_admin flag to response
    admin_status = await is_admin(user)
    user_dict = user.model_dump()
    user_dict['is_admin'] = admin_status
    
    return user_dict


@api_router.get("/auth/is-admin")
async def check_admin(request: Request, session_token: Optional[str] = Cookie(None)):
    """Check if current user is admin"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    admin_status = await is_admin(user)
    return {"is_admin": admin_status}


@api_router.post("/auth/logout")
async def logout(request: Request, response: Response, session_token: Optional[str] = Cookie(None)):
    """Logout user"""
    token = session_token
    if not token:
        auth_header = request.headers.get('Authorization')
        if auth_header and auth_header.startswith('Bearer '):
            token = auth_header.replace('Bearer ', '')
    
    if token:
        await db.user_sessions.delete_one({"session_token": token})
    
    response.delete_cookie("session_token", path="/")
    return {"message": "Logged out successfully"}


# ============= HEALTH PROFILE ROUTES =============
@api_router.post("/health-profile", response_model=HealthProfile)
async def create_or_update_health_profile(
    profile_create: HealthProfileCreate,
    request: Request,
    session_token: Optional[str] = Cookie(None)
):
    """Create or update health profile"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Check if profile exists
    existing = await db.health_profiles.find_one({"user_id": user.id}, {"_id": 0})
    
    if existing:
        # Update
        update_data = profile_create.model_dump()
        update_data['updated_at'] = datetime.now(timezone.utc).isoformat()
        await db.health_profiles.update_one(
            {"user_id": user.id},
            {"$set": update_data}
        )
        existing.update(update_data)
        if isinstance(existing['created_at'], str):
            existing['created_at'] = datetime.fromisoformat(existing['created_at'])
        if isinstance(existing['updated_at'], str):
            existing['updated_at'] = datetime.fromisoformat(existing['updated_at'])
        return HealthProfile(**existing)
    else:
        # Create new
        profile = HealthProfile(
            user_id=user.id,
            **profile_create.model_dump()
        )
        profile_dict = profile.model_dump()
        profile_dict['created_at'] = profile_dict['created_at'].isoformat()
        profile_dict['updated_at'] = profile_dict['updated_at'].isoformat()
        await db.health_profiles.insert_one(profile_dict)
        return profile


@api_router.get("/health-profile", response_model=Optional[HealthProfile])
async def get_health_profile(
    request: Request,
    session_token: Optional[str] = Cookie(None)
):
    """Get user's health profile"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    profile = await db.health_profiles.find_one({"user_id": user.id}, {"_id": 0})
    if not profile:
        return None
    
    # Convert dates
    if isinstance(profile['created_at'], str):
        profile['created_at'] = datetime.fromisoformat(profile['created_at'])
    if isinstance(profile['updated_at'], str):
        profile['updated_at'] = datetime.fromisoformat(profile['updated_at'])
    
    return HealthProfile(**profile)


@api_router.post("/health-profile/analyze")
async def analyze_health_risk(
    request: Request,
    session_token: Optional[str] = Cookie(None)
):
    """Analyze health risk using GPT-5"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    profile = await db.health_profiles.find_one({"user_id": user.id}, {"_id": 0})
    if not profile:
        raise HTTPException(status_code=404, detail="Health profile not found")
    
    # Create prompt for GPT-5
    prompt = f"""
Based on this health profile, provide a comprehensive risk assessment:

Age: {profile['age']}
Gender: {profile['gender']}
Family History: {', '.join(profile['family_history']) if profile['family_history'] else 'None reported'}
Comorbidities: {', '.join(profile['comorbidities']) if profile['comorbidities'] else 'None reported'}
Lifestyle Factors: {profile['lifestyle_factors']}
Medications: {', '.join(profile['medications']) if profile['medications'] else 'None reported'}

Provide:
1. Overall health risk level (Low/Moderate/High)
2. Key risk factors identified
3. Top 3-5 preventive screening recommendations
4. Lifestyle modification suggestions

Keep the response concise and actionable.
"""
    
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"health-analysis-{user.id}",
            system_message="You are a preventive health specialist AI. Provide evidence-based health risk assessments and screening recommendations."
        ).with_model("openai", "gpt-5")
        
        response = await chat.send_message(UserMessage(text=prompt))
        
        return {
            "analysis": response,
            "generated_at": datetime.now(timezone.utc).isoformat()
        }
    except Exception as e:
        logging.error(f"Health analysis error: {e}")
        raise HTTPException(status_code=500, detail="Health analysis failed")


# ============= SCREENING ROUTES =============
def get_guideline_based_screenings(age, gender, comorbidities, family_history):
    """Fallback: Generate screenings based on evidence-based guidelines"""
    screenings = []
    
    # Universal screenings
    screenings.append({
        "test_name": "Blood Pressure",
        "category": "Cardiovascular",
        "frequency": "Annually",
        "priority": "High",
        "guideline_source": "USPSTF",
        "reason": "Essential for cardiovascular risk assessment for all adults"
    })
    
    screenings.append({
        "test_name": "Lipid Panel",
        "category": "Cardiovascular",
        "frequency": "Every 5 years",
        "priority": "High" if age >= 40 else "Medium",
        "guideline_source": "USPSTF",
        "reason": "Assesses cholesterol levels and heart disease risk"
    })
    
    # Age and gender-specific
    if age >= 45:
        screenings.append({
            "test_name": "Fasting Blood Glucose / HbA1c",
            "category": "Metabolic",
            "frequency": "Every 3 years",
            "priority": "High",
            "guideline_source": "USPSTF",
            "reason": "Diabetes screening recommended for adults 40-70 with overweight/obesity"
        })
    
    if age >= 50:
        screenings.append({
            "test_name": "Colorectal Cancer Screening",
            "category": "Cancer",
            "frequency": "Annually (FIT) or Every 10 years (Colonoscopy)",
            "priority": "High",
            "guideline_source": "USPSTF",
            "reason": "Recommended for adults 50-75 years for colorectal cancer prevention"
        })
    
    if gender == "female":
        if age >= 21:
            screenings.append({
                "test_name": "Cervical Cancer Screening (Pap Smear)",
                "category": "Cancer",
                "frequency": "Every 3 years",
                "priority": "High" if age < 65 else "Medium",
                "guideline_source": "USPSTF",
                "reason": "Recommended for women 21-65 years"
            })
        if age >= 40:
            screenings.append({
                "test_name": "Mammogram",
                "category": "Cancer",
                "frequency": "Every 1-2 years",
                "priority": "High",
                "guideline_source": "USPSTF",
                "reason": "Breast cancer screening for women 40-74 years"
            })
    
    if gender == "male" and age >= 55:
        screenings.append({
            "test_name": "Abdominal Aortic Aneurysm Screening",
            "category": "Cardiovascular",
            "frequency": "Once",
            "priority": "Medium",
            "guideline_source": "USPSTF",
            "reason": "One-time screening for men 65-75 who have ever smoked"
        })
    
    # Risk-based
    if "Diabetes" in family_history or "Diabetes" in comorbidities:
        if not any(s["test_name"] == "Fasting Blood Glucose / HbA1c" for s in screenings):
            screenings.append({
                "test_name": "Fasting Blood Glucose / HbA1c",
                "category": "Metabolic",
                "frequency": "Annually",
                "priority": "High",
                "guideline_source": "WHO",
                "reason": "Family history of diabetes increases risk"
            })
    
    if "Hypertension" in comorbidities:
        screenings.append({
            "test_name": "Kidney Function Tests",
            "category": "Metabolic",
            "frequency": "Annually",
            "priority": "Medium",
            "guideline_source": "NICE",
            "reason": "Monitor kidney function in patients with hypertension"
        })
    
    if age >= 65:
        screenings.append({
            "test_name": "Bone Density Scan (DEXA)",
            "category": "General",
            "frequency": "Every 2 years",
            "priority": "High" if gender == "female" else "Medium",
            "guideline_source": "USPSTF",
            "reason": "Osteoporosis screening for adults 65 and older"
        })
    
    return screenings

@api_router.post("/screenings/generate")
async def generate_screening_plan(
    request: Request,
    session_token: Optional[str] = Cookie(None)
):
    """Generate personalized screening plan using AI or guideline-based fallback"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    profile = await db.health_profiles.find_one({"user_id": user.id}, {"_id": 0})
    if not profile:
        raise HTTPException(status_code=404, detail="Health profile not found")
    
    # Use guideline-based recommendations (fallback due to budget constraints)
    screenings_data = get_guideline_based_screenings(
        profile['age'], 
        profile['gender'],
        profile.get('comorbidities', []),
        profile.get('family_history', [])
    )
    method_used = "guideline-based"
    
    try:
        # Delete existing screenings for this user
        await db.screening_recommendations.delete_many({"user_id": user.id})
        
        # Create screening recommendations
        created_screenings = []
        for screening in screenings_data:
            # Calculate next due date based on frequency
            next_due = datetime.now(timezone.utc)
            frequency_lower = screening['frequency'].lower()
            if 'annual' in frequency_lower or 'year' in frequency_lower:
                next_due = next_due + timedelta(days=30)  # Start in 1 month
            elif 'month' in frequency_lower:
                if '6' in frequency_lower:
                    next_due = next_due + timedelta(days=30)
                else:
                    next_due = next_due + timedelta(days=14)
            elif 'week' in frequency_lower:
                next_due = next_due + timedelta(days=7)
            else:
                next_due = next_due + timedelta(days=30)
            
            rec = ScreeningRecommendation(
                user_id=user.id,
                test_name=screening['test_name'],
                category=screening['category'],
                frequency=screening['frequency'],
                next_due_date=next_due,
                priority=screening['priority'],
                guideline_source=screening['guideline_source'],
                reason=screening['reason']
            )
            
            rec_dict = rec.model_dump()
            rec_dict['next_due_date'] = rec_dict['next_due_date'].isoformat()
            rec_dict['created_at'] = rec_dict['created_at'].isoformat()
            await db.screening_recommendations.insert_one(rec_dict)
            created_screenings.append(rec)
        
        return {
            "message": "Screening plan generated successfully",
            "screenings_count": len(created_screenings),
            "method": method_used,
            "screenings": created_screenings
        }
        
    except Exception as e:
        logging.error(f"Screening generation error: {e}")
        raise HTTPException(status_code=500, detail=f"Screening generation failed: {str(e)}")


@api_router.get("/screenings", response_model=List[ScreeningRecommendation])
async def get_screenings(
    request: Request,
    session_token: Optional[str] = Cookie(None)
):
    """Get all screening recommendations"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    screenings = await db.screening_recommendations.find(
        {"user_id": user.id},
        {"_id": 0}
    ).to_list(1000)
    
    for screening in screenings:
        if isinstance(screening['next_due_date'], str):
            screening['next_due_date'] = datetime.fromisoformat(screening['next_due_date'])
        if isinstance(screening['created_at'], str):
            screening['created_at'] = datetime.fromisoformat(screening['created_at'])
    
    return [ScreeningRecommendation(**s) for s in screenings]


@api_router.get("/screenings/alerts")
async def get_screening_alerts(
    request: Request,
    session_token: Optional[str] = Cookie(None)
):
    """Get upcoming and overdue screening alerts"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    now = datetime.now(timezone.utc)
    upcoming_threshold = now + timedelta(days=30)
    
    all_screenings = await db.screening_recommendations.find(
        {"user_id": user.id},
        {"_id": 0}
    ).to_list(1000)
    
    overdue = []
    upcoming = []
    
    for screening in all_screenings:
        if isinstance(screening['next_due_date'], str):
            screening['next_due_date'] = datetime.fromisoformat(screening['next_due_date'])
        if isinstance(screening['created_at'], str):
            screening['created_at'] = datetime.fromisoformat(screening['created_at'])
        
        due_date = screening['next_due_date']
        
        if due_date < now:
            overdue.append(screening)
        elif due_date <= upcoming_threshold:
            upcoming.append(screening)
    
    return {
        "overdue": [ScreeningRecommendation(**s) for s in overdue],
        "upcoming": [ScreeningRecommendation(**s) for s in upcoming],
        "overdue_count": len(overdue),
        "upcoming_count": len(upcoming)
    }


@api_router.put("/screenings/{screening_id}/complete")
async def mark_screening_complete(
    screening_id: str,
    request: Request,
    session_token: Optional[str] = Cookie(None)
):
    """Mark screening as completed and update next due date"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    screening = await db.screening_recommendations.find_one(
        {"id": screening_id, "user_id": user.id},
        {"_id": 0}
    )
    
    if not screening:
        raise HTTPException(status_code=404, detail="Screening not found")
    
    # Calculate next due date
    frequency_lower = screening['frequency'].lower()
    if 'annual' in frequency_lower or 'year' in frequency_lower:
        next_due = datetime.now(timezone.utc) + timedelta(days=365)
    elif '6 month' in frequency_lower:
        next_due = datetime.now(timezone.utc) + timedelta(days=180)
    elif 'month' in frequency_lower:
        next_due = datetime.now(timezone.utc) + timedelta(days=30)
    elif 'week' in frequency_lower:
        next_due = datetime.now(timezone.utc) + timedelta(days=7)
    else:
        next_due = datetime.now(timezone.utc) + timedelta(days=365)
    
    await db.screening_recommendations.update_one(
        {"id": screening_id},
        {"$set": {"next_due_date": next_due.isoformat()}}
    )
    
    return {"message": "Screening marked as complete", "next_due_date": next_due.isoformat()}


# ============= ANALYTICS ROUTES =============
@api_router.get("/analytics/overview")
async def get_analytics_overview(
    request: Request,
    session_token: Optional[str] = Cookie(None)
):
    """Get analytics overview - ADMIN ONLY"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Check admin access
    if not await is_admin(user):
        raise HTTPException(status_code=403, detail="Admin access required")
    
    # Count totals
    total_users = await db.users.count_documents({})
    total_profiles = await db.health_profiles.count_documents({})
    total_screenings = await db.screening_recommendations.count_documents({})
    total_test_results = await db.test_results.count_documents({})
    
    # Active users (logged in last 7 days)
    seven_days_ago = datetime.now(timezone.utc) - timedelta(days=7)
    active_users_7d = await db.user_sessions.count_documents({
        "created_at": {"$gte": seven_days_ago.isoformat()}
    })
    
    # Active users (logged in last 30 days)
    thirty_days_ago = datetime.now(timezone.utc) - timedelta(days=30)
    active_users_30d = await db.user_sessions.count_documents({
        "created_at": {"$gte": thirty_days_ago.isoformat()}
    })
    
    # Get user registration trend (last 30 days)
    users_list = await db.users.find({}, {"_id": 0, "created_at": 1}).to_list(10000)
    
    registration_by_date = {}
    for user_doc in users_list:
        created_at = user_doc.get('created_at')
        if isinstance(created_at, str):
            created_at = datetime.fromisoformat(created_at)
        if created_at and created_at >= thirty_days_ago:
            date_key = created_at.strftime('%Y-%m-%d')
            registration_by_date[date_key] = registration_by_date.get(date_key, 0) + 1
    
    # Get screening categories distribution
    screenings_list = await db.screening_recommendations.find({}, {"_id": 0, "category": 1}).to_list(10000)
    category_counts = {}
    for screening in screenings_list:
        category = screening.get('category', 'Unknown')
        category_counts[category] = category_counts.get(category, 0) + 1
    
    # Get test results with abnormal flags
    abnormal_results = await db.test_results.count_documents({"is_abnormal": True})
    normal_results = total_test_results - abnormal_results
    
    return {
        "total_users": total_users,
        "total_profiles": total_profiles,
        "total_screenings": total_screenings,
        "total_test_results": total_test_results,
        "active_users_7d": active_users_7d,
        "active_users_30d": active_users_30d,
        "registration_trend": registration_by_date,
        "screening_categories": category_counts,
        "test_results_breakdown": {
            "normal": normal_results,
            "abnormal": abnormal_results
        },
        "profile_completion_rate": round((total_profiles / total_users * 100) if total_users > 0 else 0, 1)
    }


@api_router.get("/analytics/users")
async def get_user_analytics(
    request: Request,
    session_token: Optional[str] = Cookie(None)
):
    """Get detailed user analytics - ADMIN ONLY"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Check admin access
    if not await is_admin(user):
        raise HTTPException(status_code=403, detail="Admin access required")
    
    # Get all users with their data
    users_list = await db.users.find({}, {"_id": 0, "id": 1, "email": 1, "name": 1, "created_at": 1}).to_list(10000)
    
    # Enrich with profile and activity data
    user_details = []
    for user_doc in users_list:
        user_id = user_doc.get('id')
        
        # Check if profile exists
        has_profile = await db.health_profiles.count_documents({"user_id": user_id}) > 0
        
        # Count screenings and results
        screening_count = await db.screening_recommendations.count_documents({"user_id": user_id})
        result_count = await db.test_results.count_documents({"user_id": user_id})
        
        # Get last session
        last_session = await db.user_sessions.find_one(
            {"user_id": user_id},
            {"_id": 0, "created_at": 1},
            sort=[("created_at", -1)]
        )
        
        user_details.append({
            "user_id": user_id,
            "email": user_doc.get('email'),
            "name": user_doc.get('name'),
            "created_at": user_doc.get('created_at'),
            "has_profile": has_profile,
            "screening_count": screening_count,
            "result_count": result_count,
            "last_active": last_session.get('created_at') if last_session else None
        })
    
    return {
        "users": user_details,
        "total_count": len(user_details)
    }


# ============= TEST RESULTS ROUTES =============
@api_router.post("/test-results", response_model=TestResult)
async def create_test_result(
    result_create: TestResultCreate,
    request: Request,
    session_token: Optional[str] = Cookie(None)
):
    """Add a test result"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    result = TestResult(
        user_id=user.id,
        **result_create.model_dump()
    )
    
    result_dict = result.model_dump()
    result_dict['result_date'] = result_dict['result_date'].isoformat()
    result_dict['created_at'] = result_dict['created_at'].isoformat()
    await db.test_results.insert_one(result_dict)
    
    return result


@api_router.get("/test-results", response_model=List[TestResult])
async def get_test_results(
    request: Request,
    session_token: Optional[str] = Cookie(None)
):
    """Get all test results"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    results = await db.test_results.find(
        {"user_id": user.id},
        {"_id": 0}
    ).sort("result_date", -1).to_list(1000)
    
    for result in results:
        if isinstance(result['result_date'], str):
            result['result_date'] = datetime.fromisoformat(result['result_date'])
        if isinstance(result['created_at'], str):
            result['created_at'] = datetime.fromisoformat(result['created_at'])
    
    return [TestResult(**r) for r in results]


# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
