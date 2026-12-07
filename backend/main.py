from sqlalchemy import text
from fastapi import FastAPI, HTTPException
from backend.database import engine, tables
from backend.api.drivespace import router as drivespace_router
from backend.api.backuphistory import router as backuphistory_router
from fastapi.middleware.cors import CORSMiddleware

 
app = FastAPI(
    title="SQL Server API",
    description="Trying to build API endpoints with Microsoft SQL Server database",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(drivespace_router)
app.include_router(backuphistory_router)

@app.get("/")
def get_root():
    return {
        "message": "Welcome to the SQL Server API"
    }
 