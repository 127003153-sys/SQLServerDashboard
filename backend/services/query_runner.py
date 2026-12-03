from pathlib import Path
from sqlalchemy import text
from backend.database import engine


def run_sql_file(folder: str, filename: str):
    sql_path = Path("backend/sql") / folder / filename

    query = sql_path.read_text(encoding="utf-8")

    with engine.connect() as conn:
        result = conn.execute(text(query))
        return [dict(row._mapping) for row in result]