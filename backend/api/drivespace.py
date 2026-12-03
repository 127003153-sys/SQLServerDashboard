from fastapi import APIRouter
from backend.services.query_runner import run_sql_file

router = APIRouter(
    prefix="/drivespace",
    tags=["Drive Space"]
)

@router.get("/all")
def all_drives():
    return run_sql_file(
        "DriveSPace",
        "all_drives.sql"
    )

@router.get("/critical")
def critical_drives():
    return run_sql_file(
        "DriveSPace",
        "critical_servers_and_drives.sql"
    )

@router.get("/capacity-summary")
def capacity_summary():
    return run_sql_file(
        "DriveSPace",
        "server_capacity_summary.sql"
    )

@router.get("/distribution")
def distribution():
    return run_sql_file(
        "DriveSPace",
        "drive_distribution_by_server.sql"
    )

@router.get("/utilization")
def utilization():
    return run_sql_file(
        "DriveSPace",
        "enterprise_storage_utilization.sql"
    )

@router.get("/free-space-pct")
def free_space_pct():
    return run_sql_file(
        "DriveSPace",
        "free_space_pct.sql"
    )

@router.get("/largest-drives")
def largest_drives():
    return run_sql_file(
        "DriveSPace",
        "largest_drives.sql"
    )

@router.get("/least-free-space")
def least_free_space():
    return run_sql_file(
        "DriveSPace",
        "top_10_drives_with_least_free_space.sql"
    )