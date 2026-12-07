from fastapi import APIRouter
from backend.services.query_runner import run_sql_file

router = APIRouter(
    prefix="/backuphistory",
    tags=["Backup History"]
)

@router.get("/all")
def all_backups():
    return run_sql_file(
        "BackupHistory",
        "all_backups.sql"
    )