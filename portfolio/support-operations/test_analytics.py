import sqlite3
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from analytics import analyze, load_csv
from support_metrics import DATA

class AnalyticsTests(unittest.TestCase):
    def test_baseline(self):
        result = analyze(DATA)
        self.assertEqual(result["tickets"],12)
        self.assertEqual(result["backlog"],3)
        self.assertEqual(result["lowest_target_attainment_queue"],"Technical")
    def test_empty(self):
        self.assertIsNone(analyze([])["resolution_pct"])
    def test_duplicate(self):
        with self.assertRaises(sqlite3.IntegrityError):
            analyze([DATA[0],DATA[0]])
    def test_invalid_csv(self):
        with TemporaryDirectory() as folder:
            p = Path(folder)/"tickets.csv"
            p.write_text("id,category,opened_date,resolution_hours,resolved\n1,Billing,2026-01-01,nan,1\n")
            with self.assertRaises(ValueError):
                load_csv(p)

if __name__ == "__main__":
    unittest.main()
