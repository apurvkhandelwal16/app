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

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify your frontend domain
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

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
            logger.info(f"Attempting to validate session_id with Emergent: {session_create.session_id[:20]}...")
            async with http_session.get(
                EMERGENT_SESSION_URL,
                headers={"X-Session-ID": session_create.session_id}
            ) as resp:
                logger.info(f"Emergent session validation response status: {resp.status}")
                
                if resp.status != 200:
                    error_text = await resp.text()
                    logger.error(f"Session validation failed with status {resp.status}: {error_text}")
                    raise HTTPException(status_code=401, detail="Invalid session ID")
                
                data = await resp.json()
                logger.info(f"Session validation successful for user: {data.get('email', 'unknown')}")
                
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
                    logger.info(f"Created new user: {user.email}")
                else:
                    # Convert existing user
                    if isinstance(existing_user['created_at'], str):
                        existing_user['created_at'] = datetime.fromisoformat(existing_user['created_at'])
                    user = User(**existing_user)
                    logger.info(f"Found existing user: {user.email}")
                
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
                logger.info(f"Created session for user: {user.email}")
                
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
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Session creation error: {str(e)}", exc_info=True)
            raise HTTPException(status_code=500, detail=f"Session creation failed: {str(e)}")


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
    
    # Convert ISO strings to datetime
    if isinstance(profile.get('created_at'), str):
        profile['created_at'] = datetime.fromisoformat(profile['created_at'])
    if isinstance(profile.get('updated_at'), str):
        profile['updated_at'] = datetime.fromisoformat(profile['updated_at'])
    
    return HealthProfile(**profile)


# ============= MOUNT ROUTER =============
app.include_router(api_router)


# Root health check
@app.get("/")
async def health_check():
    return {
        "status": "ok",
        "service": "LeadTime Healthcare API",
        "timestamp": datetime.now(timezone.utc).isoformat()
    }


# Startup event
@app.on_event("startup")
async def startup_event():
    logger.info("=== LeadTime Healthcare API Starting ===")
    logger.info(f"MongoDB URL: {mongo_url[:30]}...")
    logger.info(f"Database: {os.environ['DB_NAME']}")
    logger.info(f"Session URL: {EMERGENT_SESSION_URL}")
    logger.info(f"Admin emails configured: {len(ADMIN_EMAILS)}")
    logger.info("=== API Ready ===")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)