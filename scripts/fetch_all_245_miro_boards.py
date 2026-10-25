import json
import urllib.request
import time

token = "eyJtaXJvLm9yaWdpbiI6ImV1MDEifQ_nvuvcO-pmoiV5jfSVd8uowHbkL4"
headers = {"Authorization": f"Bearer {token}", "Accept": "application/json"}

all_boards = []
offset = 0
limit = 50

while True:
    url = f"https://api.miro.com/v2/boards?limit={limit}&offset={offset}"
    print(f"Fetching offset {offset}...")
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req) as resp:
        data = json.load(resp)
        boards = data.get("data", [])
        all_boards.extend(boards)
        total = data.get("total", 0)
        print(f"  Got {len(boards)} boards (total so far: {len(all_boards)} / {total})")
        if len(all_boards) >= total or not boards:
            break
        offset += len(boards)
    time.sleep(0.2)

print(f"\nFetched {len(all_boards)} total boards from Miro!")

with open("c:/Users/admin/Documents/AntiGravity Projects/Parchment/scripts/all_miro_boards_245.json", "w", encoding="utf-8") as f:
    json.dump(all_boards, f, indent=2)

print("\n--- Searching for Courses boards ---")
for b in all_boards:
    name = b.get("name", "")
    n_lower = name.lower()
    if any(k in n_lower for k in ["sketch", "course", "life", "portfolio", "bootcamp", "ux"]):
        print(f"ID: {b.get('id')} | Name: '{name}'")
