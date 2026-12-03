from sqlalchemy import text
from fastapi import FastAPI, HTTPException
from backend.database import engine, tables
from backend.api.drivespace import router as drivespace_router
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


 
@app.get("/")
def get_root():
    return {
        "message": "Welcome to the SQL Server API"
    }
 
@app.get("/db-health")
def database_health():
    with engine.connect() as connection:
        result = connection.execute(
            text("""
                SELECT
                    @@SERVERNAME AS server_name,
                    DB_NAME() AS database_name,
                    GETDATE() AS server_time
            """)
        )
        row = result.mappings().one()
 
        return {
            "status": "Connected successfully",
            "server_name": row["server_name"],
            "database_name": row["database_name"],
            "server_time": row["server_time"]
        }
 
@app.get("/tables")
def get_tables():
    return {
        "tables": tables
    }
 
@app.get("/tables/{table_name}")
def get_table_data(table_name: str, limit: int = 10):
    if table_name not in tables:
        raise HTTPException(
            status_code=404,
            detail=f"Table '{table_name}' is not configured or doesn't exist in the current database."
        )
 
    with engine.connect() as conn:
        result = conn.execute(
            text(f"""
                SELECT TOP {limit} * FROM [{table_name}]
            """)
        )
        rows = [dict(row._mapping) for row in result]
 
    return {
        "table_name": table_name,
        "count": len(rows),
        "data": rows
    }
 
