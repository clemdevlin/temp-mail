from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone
import httpx
import random
import string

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

# Mail.tm API base URL
MAIL_TM_BASE_URL = "https://api.mail.tm"

# Models
class CreateAccountRequest(BaseModel):
    address: str
    password: str

class TokenRequest(BaseModel):
    address: str
    password: str

class AccountResponse(BaseModel):
    id: str
    address: str
    
class TokenResponse(BaseModel):
    token: str
    id: str

# Helper function to generate random password
def generate_password(length=16):
    characters = string.ascii_letters + string.digits + "!@#$%^&*"
    return ''.join(random.choice(characters) for _ in range(length))

@api_router.get("/")
async def root():
    return {"message": "Temporary Email API"}

# Get available domains from Mail.tm
@api_router.get("/email/domains")
async def get_domains():
    async with httpx.AsyncClient() as client:
        try:
            response = await client.get(f"{MAIL_TM_BASE_URL}/domains")
            response.raise_for_status()
            return response.json()
        except httpx.HTTPError as e:
            raise HTTPException(status_code=500, detail=f"Failed to fetch domains: {str(e)}")

# Create a new account
@api_router.post("/email/create-account")
async def create_account(request: CreateAccountRequest):
    async with httpx.AsyncClient() as client:
        try:
            response = await client.post(
                f"{MAIL_TM_BASE_URL}/accounts",
                json={
                    "address": request.address,
                    "password": request.password
                }
            )
            response.raise_for_status()
            return response.json()
        except httpx.HTTPError as e:
            error_detail = e.response.text if hasattr(e, 'response') else str(e)
            raise HTTPException(status_code=500, detail=f"Failed to create account: {error_detail}")

# Get authentication token
@api_router.post("/email/get-token")
async def get_token(request: TokenRequest):
    async with httpx.AsyncClient() as client:
        try:
            response = await client.post(
                f"{MAIL_TM_BASE_URL}/token",
                json={
                    "address": request.address,
                    "password": request.password
                }
            )
            response.raise_for_status()
            return response.json()
        except httpx.HTTPError as e:
            error_detail = e.response.text if hasattr(e, 'response') else str(e)
            raise HTTPException(status_code=500, detail=f"Failed to get token: {error_detail}")

# Get messages for an account
@api_router.get("/email/messages")
async def get_messages(token: str):
    async with httpx.AsyncClient() as client:
        try:
            response = await client.get(
                f"{MAIL_TM_BASE_URL}/messages",
                headers={"Authorization": f"Bearer {token}"}
            )
            response.raise_for_status()
            return response.json()
        except httpx.HTTPError as e:
            error_detail = e.response.text if hasattr(e, 'response') else str(e)
            raise HTTPException(status_code=500, detail=f"Failed to fetch messages: {error_detail}")

# Get a specific message by ID
@api_router.get("/email/message/{message_id}")
async def get_message(message_id: str, token: str):
    async with httpx.AsyncClient() as client:
        try:
            response = await client.get(
                f"{MAIL_TM_BASE_URL}/messages/{message_id}",
                headers={"Authorization": f"Bearer {token}"}
            )
            response.raise_for_status()
            return response.json()
        except httpx.HTTPError as e:
            error_detail = e.response.text if hasattr(e, 'response') else str(e)
            raise HTTPException(status_code=500, detail=f"Failed to fetch message: {error_detail}")

# Delete a message
@api_router.delete("/email/message/{message_id}")
async def delete_message(message_id: str, token: str):
    async with httpx.AsyncClient() as client:
        try:
            response = await client.delete(
                f"{MAIL_TM_BASE_URL}/messages/{message_id}",
                headers={"Authorization": f"Bearer {token}"}
            )
            response.raise_for_status()
            return {"success": True, "message": "Message deleted"}
        except httpx.HTTPError as e:
            error_detail = e.response.text if hasattr(e, 'response') else str(e)
            raise HTTPException(status_code=500, detail=f"Failed to delete message: {error_detail}")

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