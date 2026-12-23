from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.db import fetch_one
from app.routers import (
    auth_router,
    mentor_router,
    observatory_router,
    privacy_router,
    profile_router,
    recommendations_router,
    tags_router,
)

app = FastAPI(
    title="IEEE 荣誉班学生画像与科研推荐系统 API",
    description="Database Lab 04 · Topic 12 (MySQL 8.0 + FastAPI)",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router)
app.include_router(profile_router.router)
app.include_router(tags_router.router)
app.include_router(recommendations_router.router)
app.include_router(privacy_router.router)
app.include_router(mentor_router.router)
app.include_router(observatory_router.router)


@app.get("/api/health")
def health_check():
    row = fetch_one("SELECT VERSION() AS mysql_version, DATABASE() AS database_name")
    return {"status": "healthy", "database": row}
