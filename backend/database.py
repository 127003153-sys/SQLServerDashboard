from sqlalchemy import create_engine
from sqlalchemy.engine import URL
 
from backend.config import (
    DB_SERVER,
    DB_NAME,
    DB_USER,
    DB_PASSWORD,
    DB_DRIVER,
    DB_ENCRYPT,
    DB_TRUST_SERVER_CERTIFICATE,
    DB_TABLES
)
 
required_values = {
    "DB_SERVER": DB_SERVER,
    "DB_NAME": DB_NAME,
    "DB_USER": DB_USER,
    "DB_PASSWORD": DB_PASSWORD,
    "DB_TABLES": DB_TABLES
}
 
missing_values = [key for key, value in required_values.items() if not value]
 
if missing_values:
    raise RuntimeError(
        f"Missing database configuration values: {', '.join(missing_values)}"
    )
 
connection_url = URL.create(
    "mssql+pyodbc",
    username=DB_USER,
    password=DB_PASSWORD,
    host=DB_SERVER,
    database=DB_NAME,
    query={
        "driver": DB_DRIVER,
        "Encrypt": DB_ENCRYPT,
        "TrustServerCertificate": DB_TRUST_SERVER_CERTIFICATE
    }
)
 
engine = create_engine(
    connection_url,
    pool_pre_ping=True
)
 
tables = required_values["DB_TABLES"]
 

