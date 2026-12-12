"""Support operations analytics: validated CSV ingestion and SLA-oriented KPI reporting."""
import argparse
import csv
import json
import math
import sqlite3
from datetime import date
from pathlib import Path
from support_metrics import DATA

QUERY = """
SELECT category, COUNT(*) AS tickets, SUM(resolved) AS resolved,
       COUNT(*)-SUM(resolved) AS backlog,
       ROUND(100.0*SUM(resolved)/COUNT(*),2) AS resolution_pct,
       ROUND(AVG(resolution_hours),2) AS avg_resolution_hours,
       ROUND(100.0*SUM(CASE WHEN resolved=1 AND resolution_hours<=? THEN 1 ELSE 0 END)
             /NULLIF(SUM(resolved),0),2) AS within_target_pct
FROM tickets GROUP BY category ORDER BY category
"""

def load_csv(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.DictReader(stream)
        required = {"id", "category", "opened_date", "resolution_hours", "resolved"}
        if not required.issubset(reader.fieldnames or []) or len(set(reader.fieldnames)) != len(reader.fieldnames):
            raise ValueError("Expected unique columns: " + ", ".join(sorted(required)))
        rows = []
        for line, r in enumerate(reader, 2):
            try:
                if None in r:
                    raise ValueError("extra fields")
                category = r["category"].strip()
                opened = date.fromisoformat(r["opened_date"]).isoformat()
                status = int(r["resolved"])
                hours = float(r["resolution_hours"]) if r["resolution_hours"].strip() else None
                if not category or status not in (0, 1) or (status == 1) != (hours is not None):
                    raise ValueError("inconsistent ticket")
                if hours is not None and (not math.isfinite(hours) or hours < 0):
                    raise ValueError("invalid hours")
                rows.append((int(r["id"]), category, opened, hours, status))
            except (ValueError, AttributeError, TypeError) as exc:
                raise ValueError(f"Invalid record at CSV line {line}") from exc
    return rows

def analyze(rows, target=24):
    if not math.isfinite(target) or target <= 0:
        raise ValueError("Target hours must be positive and finite")
    db = sqlite3.connect(":memory:")
    try:
        db.row_factory = sqlite3.Row
        db.execute("CREATE TABLE tickets(id INTEGER PRIMARY KEY, category TEXT NOT NULL, opened_date TEXT NOT NULL, resolution_hours REAL, resolved INTEGER NOT NULL)")
        db.executemany("INSERT INTO tickets VALUES(?,?,?,?,?)", rows)
        groups = [dict(r) for r in db.execute(QUERY, (target,))]
        weekly = [dict(r) for r in db.execute("SELECT strftime('%Y-%W', opened_date) AS week, COUNT(*) AS opened, SUM(resolved) AS currently_resolved FROM tickets GROUP BY week ORDER BY week")]
        total = sum(g["tickets"] for g in groups)
        resolved = sum(g["resolved"] for g in groups)
        ranked = sorted((g for g in groups if g["within_target_pct"] is not None), key=lambda g:(g["within_target_pct"], -g["backlog"], g["category"]))
        return {"target_hours": target, "tickets": total, "resolved": resolved, "backlog": total-resolved,
                "resolution_pct": round(100*resolved/total,2) if total else None,
                "queue_metrics": groups, "opening_week_cohorts": weekly,
                "lowest_target_attainment_queue": ranked[0]["category"] if ranked else None}
    finally:
        db.close()

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--csv", type=Path, help="Omit to use fictional bundled records")
    p.add_argument("--target-hours", type=float, default=24)
    a = p.parse_args()
    try:
        result = analyze(load_csv(a.csv) if a.csv else DATA, a.target_hours)
    except (ValueError, OSError, sqlite3.IntegrityError) as exc:
        p.error(str(exc))
    print(json.dumps(result, indent=2, allow_nan=False))

if __name__ == "__main__":
    main()
