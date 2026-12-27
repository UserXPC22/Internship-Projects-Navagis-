import json
import re
import sys
import time
from pathlib import Path
from urllib.parse import urljoin

import requests
from bs4 import BeautifulSoup

BASE = "https://cebujeepneys.weebly.com/"
HEADERS = {"User-Agent": "JeepGo-internship-demo/1.0 (siobhanleonor13@gmail.com)"}
ROUTE_DIR = Path(__file__).parent / "route_data"
OUT = ROUTE_DIR / "routes_draft.json"
CODE = re.compile(r"^(mi-)?\d{2,3}[a-z\-]*$", re.I)
SEP = re.compile(r"\s+[-–—>→]+\s+")
TAGS = ["td", "th", "p", "div", "span", "li"]


def get(url):
    r = requests.get(url, headers=HEADERS, timeout=30)
    r.raise_for_status()
    return BeautifulSoup(r.text, "html.parser")


def route_slugs():
    soup = get(urljoin(BASE, "jeepney-routes.html"))
    slugs = []
    for a in soup.find_all("a", href=True):
        m = re.search(r"/?([a-z0-9\-]+)\.html$", a["href"])
        if m and CODE.match(m.group(1)) and m.group(1).lower() not in slugs:
            slugs.append(m.group(1).lower())
    return slugs


def stop_lists(soup):
    texts = []
    for el in soup.find_all(TAGS):
        t = el.get_text(" ", strip=True)
        if len(SEP.findall(t)) >= 4 and t.lower().count(" to ") <= 3 and t not in texts:
            texts.append(t)
    
    return [t for t in texts if not any(o != t and o in t for o in texts)]


def parse(slug):
    lists = stop_lists(get(urljoin(BASE, f"{slug}.html")))
    if not lists:
        return None
    stops = []
    for s in SEP.split(lists[0]):  
        s = re.sub(r"^from\s+", "", s.strip(" .*"), flags=re.I)
        if s and (not stops or stops[-1].lower() != s.lower()):
            stops.append(s)
    if stops and " to " in stops[0].lower():  
        stops = stops[1:]
    if len(stops) < 3:
        return None
    
    route_name = f"{stops[0]} - {stops[-1]}"[:100]
    return {
        "route_id": slug.upper(), 
        "route_name": route_name,
        "base_fare": 13, 
        "per_km_rate": 1.8, 
        "stops": stops
    }


def debug(slug):
    soup = get(urljoin(BASE, f"{slug}.html"))
    texts = {el.get_text(" ", strip=True) for el in soup.find_all(TAGS)}
    texts = sorted((t for t in texts if 120 < len(t) < 3000), key=len, reverse=True)[:8]
    print(f"===== {slug}: {len(texts)} biggest text blocks =====")
    for t in texts:
        print(f"[{len(t)} chars] {t[:350]}\n")


if len(sys.argv) > 1:  
    for slug in sys.argv[1:]:
        debug(slug)
    sys.exit()

routes, unparsed = [], []
for slug in route_slugs():
    try:
        r = parse(slug)
    except Exception as e:
        print("error", slug, e)
        unparsed.append(slug)
        continue
    if r:
        routes.append(r)
        print(f"{r['route_id']:<8} {len(r['stops']):>3} stops   {r['route_name']}")
    else:
        unparsed.append(slug)
        print("no stop list found:", slug)
    time.sleep(1)

OUT.write_text(json.dumps(routes, indent=2, ensure_ascii=False))
print(f"\nSaved {len(routes)} routes to {OUT.name}. Could not read: {unparsed or 'none'}")