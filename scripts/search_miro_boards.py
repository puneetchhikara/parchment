import json
import urllib.request

token = "eyJtaXJvLm9yaWdpbiI6ImV1MDEifQ_nvuvcO-pmoiV5jfSVd8uowHbkL4"
headers = {"Authorization": f"Bearer {token}", "Accept": "application/json"}

all_boards = []
cursor = None
while True:
    url = "https://api.miro.com/v2/boards?limit=50" + (f"&cursor={cursor}" if cursor else "")
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req) as resp:
        data = json.load(resp)
        boards = data.get("data", [])
        all_boards.extend(boards)
        cursor = data.get("cursor")
        if not cursor or not boards:
            break

print(f"Total boards in Miro account: {len(all_boards)}")
with open("c:/Users/admin/Documents/AntiGravity Projects/Parchment/scripts/all_miro_boards.json", "w", encoding="utf-8") as f:
    json.dump(all_boards, f, indent=2)

print("\n--- Potential matches for Courses boards ---")
for b in all_boards:
    name = b.get("name", "")
    n_lower = name.lower()
    if any(k in n_lower for k in ["sketch", "course", "life", "portfolio", "bootcamp", "designing your life", "ux design"]):
        print(f"ID: {b.get('id')} | Name: '{name}'")
