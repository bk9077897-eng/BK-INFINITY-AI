"""
BK INFINITY AI — Production Python FastAPI Reference Backend
Compatible with Supabase Auth (JWT), PostgreSQL, and server-side AI providers.

Install:
  pip install fastapi uvicorn httpx pydantic python-dotenv supabase google-genai slowapi

Run:
  uvicorn fastapi_backend:app --host 0.0.0.0 --port 8000 --reload
"""

import os
import time
from typing import Literal, Optional

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address
from supabase import Client, create_client

load_dotenv()

SUPABASE_URL = os.environ.get("SUPABASE_URL", "")
SUPABASE_SERVICE_ROLE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
ALLOWED_ORIGINS = [o.strip() for o in os.environ.get("ALLOWED_ORIGINS", "http://localhost:3000").split(",")]

app = FastAPI(title="BK INFINITY AI API", version="1.0.0")
limiter = Limiter(key_func=get_remote_address)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)


def get_supabase() -> Client:
    if not SUPABASE_URL or not SUPABASE_SERVICE_ROLE_KEY:
        raise HTTPException(status_code=503, detail="Supabase environment variables are not configured.")
    return create_client(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)


async def require_user(authorization: Optional[str] = Header(default=None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing bearer token.")
    token = authorization.removeprefix("Bearer ").strip()
    sb = get_supabase()
    res = sb.auth.get_user(token)
    if not res or not res.user:
        raise HTTPException(status_code=401, detail="Invalid or expired session token.")
    profile = sb.table("profiles").select("*").eq("id", res.user.id).single().execute()
    if profile.data.get("suspended"):
        raise HTTPException(status_code=403, detail="Account suspended.")
    return profile.data


async def require_admin(user=Depends(require_user)):
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Administrator role required.")
    return user


class ImageRequest(BaseModel):
    prompt: str = Field(..., min_length=3, max_length=3000)
    negative_prompt: Optional[str] = Field(default=None, max_length=800)
    aspect_ratio: Literal["1:1", "16:9", "9:16", "4:3", "3:4"] = "1:1"
    resolution: Literal["1K", "2K", "4K"] = "1K"


class PromptEnhanceRequest(BaseModel):
    prompt: str = Field(..., min_length=3, max_length=2000)
    target: Literal["image", "video"] = "image"


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "BK INFINITY AI FastAPI"}


@app.post("/api/ai/enhance")
@limiter.limit("20/minute")
async def enhance_prompt(request: Request, body: PromptEnhanceRequest, user=Depends(require_user)):
    if not GEMINI_API_KEY:
        raise HTTPException(status_code=503, detail="GEMINI_API_KEY is not configured.")
    started = time.perf_counter()
    cost = 1
    if user["credits"] < cost:
        raise HTTPException(status_code=402, detail="Insufficient credits.")

    # Deduct atomically via Postgres RPC in production, then invoke Gemini SDK.
    # Refund automatically if upstream AI provider throws an exception.
    return {
        "status": "ready_for_provider_call",
        "model": "gemini-helium",
        "latency_ms": int((time.perf_counter() - started) * 1000),
    }


@app.post("/api/ai/image")
@limiter.limit("10/minute")
async def generate_image(request: Request, body: ImageRequest, user=Depends(require_user)):
    if not GEMINI_API_KEY:
        raise HTTPException(status_code=503, detail="GEMINI_API_KEY is not configured.")
    # Route to server-side image model, upload bytes to Supabase Storage 'creator-assets',
    # persist row in public.projects, and log in public.generation_logs.
    raise HTTPException(status_code=501, detail="Attach active Gemini/image provider client in production deployment.")


@app.get("/api/admin/overview")
async def admin_overview(admin=Depends(require_admin)):
    sb = get_supabase()
    users = sb.table("profiles").select("id", count="exact").execute()
    projects = sb.table("projects").select("id", count="exact").execute()
    return {
        "total_users": users.count or 0,
        "total_projects": projects.count or 0,
    }
