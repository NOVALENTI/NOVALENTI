"""Synthetic support operations case study. Python 3.10+, no dependencies."""
import sqlite3

DATA = [
    (1, 'Billing', '2026-01-05', 2, 1),
    (2, 'Billing', '2026-01-06', 30, 1),
    (3, 'Billing', '2026-01-07', None, 0),
    (4, 'Billing', '2026-01-08', 6, 1),
    (5, 'Account', '2026-01-05', 4, 1),
    (6, 'Account', '2026-01-06', 12, 1),
    (7, 'Account', '2026-01-07', 20, 1),
    (8, 'Account', '2026-01-08', None, 0),
    (9, 'Technical', '2026-01-05', 48, 1),
    (10, 'Technical', '2026-01-06', 36, 1),
    (11, 'Technical', '2026-01-07', 8, 1),
    (12, 'Technical', '2026-01-08', None, 0),
]

QUERY = """
SELECT category,
       COUNT(*) AS tickets,
       SUM(resolved) AS resolved,
       COUNT(*) - SUM(resolved) AS backlog,
       ROUND(100.0 * SUM(resolved) / COUNT(*), 1) AS resolution_pct,
       ROUND(AVG(resolution_hours), 1) AS avg_resolution_hours,
       ROUND(100.0 * SUM(CASE WHEN resolved = 1 AND resolution_hours <= 24
                             THEN 1 ELSE 0 END)
             / NULLIF(SUM(resolved), 0), 1) AS within_24h_pct
FROM tickets
GROUP BY category
ORDER BY within_24h_pct ASC, category;
"""


def report():
    with sqlite3.connect(':memory:') as db:
        db.execute('''CREATE TABLE tickets (
            id INTEGER PRIMARY KEY, category TEXT NOT NULL,
            opened_date TEXT NOT NULL, resolution_hours REAL,
            resolved INTEGER NOT NULL CHECK(resolved IN (0, 1)),
            CHECK((resolved = 0 AND resolution_hours IS NULL) OR
                  (resolved = 1 AND resolution_hours IS NOT NULL
                   AND resolution_hours >= 0)))''')
        db.executemany('INSERT INTO tickets VALUES (?, ?, ?, ?, ?)', DATA)
        return db.execute(QUERY).fetchall()


def main():
    rows = report()
    expected = [
        ('Technical', 4, 3, 1, 75.0, 30.7, 33.3),
        ('Billing', 4, 3, 1, 75.0, 12.7, 66.7),
        ('Account', 4, 3, 1, 75.0, 12.0, 100.0),
    ]
    if rows != expected:
        raise AssertionError(f'Unexpected report: {rows!r}')
    print('Category | Tickets | Resolved | Backlog | Resolution % | Avg hours | Within 24h %')
    for row in rows:
        print(' | '.join(str(value) for value in row))
    print('Validation passed: all three category reports match expected results.')


if __name__ == '__main__':
    main()
