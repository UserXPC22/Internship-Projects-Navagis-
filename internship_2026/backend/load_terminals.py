import json
import time
from pathlib import Path

import requests
from sqlalchemy import text
from database import SessionLocal

HERE = Path(__file__).parent
DATA = HERE / "route_data" / "terminals.json"
CACHE = HERE / "route_data" / "geocache.json"
NOMINATIM = "https://nominatim.openstreetmap.org/search"
HEADERS = {"User-Agent": "JeepGo-internship-demo/1.0 (put-your-email-here)"}

cache = json.loads(CACHE.read_text()) if CACHE.exists() else {}


def geocode(name):
    if cache.get(name):
        return cache[name]
    params = {
        "q": f"{name}, Cebu, Philippines", "format": "json", "limit": 1,
        "countrycodes": "ph", "viewbox": "123.70,10.55,124.10,10.05", "bounded": 1,
    }
    res = requests.get(NOMINATIM, params=params, headers=HEADERS, timeout=30).json()
    time.sleep(1.1)  
    cache[name] = [float(res[0]["lat"]), float(res[0]["lon"])] if res else None
    CACHE.write_text(json.dumps(cache, indent=2, ensure_ascii=False))
    return cache[name]


db = SessionLocal()
db.execute(text("""
    CREATE TABLE IF NOT EXISTS terminals (
        terminal_id SERIAL PRIMARY KEY,
        name VARCHAR(150) NOT NULL UNIQUE,
        area VARCHAR(100),
        location GEOGRAPHY(POINT, 4326) NOT NULL
    )
"""))
db.commit()

failed = []
for t in json.loads(DATA.read_text()):
    pt = t["location"] if t.get("location") else geocode(t["query"])
    if not pt:
        failed.append(t["name"])
        print(f"!! not found: {t['name']}  (give it a \"location\": [lat, lng])")
        continue
    print(f"{t['name']:<34} {pt[0]:.5f}, {pt[1]:.5f}")
    db.execute(
        text("""
            INSERT INTO terminals (name, area, location)
            VALUES (:n, :a, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography)
            ON CONFLICT (name) DO UPDATE SET area = EXCLUDED.area, location = EXCLUDED.location
        """),
        {"n": t["name"], "a": t.get("area"), "lat": pt[0], "lng": pt[1]},
    )
db.commit()
db.close()
print("\nNot found:", failed or "none")