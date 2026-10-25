import json
import urllib.request
import time
import sys

token = "eyJtaXJvLm9yaWdpbiI6ImV1MDEifQ_nvuvcO-pmoiV5jfSVd8uowHbkL4"
headers = {"Authorization": f"Bearer {token}", "Accept": "application/json"}

with open("c:/Users/admin/Documents/AntiGravity Projects/Parchment/scripts/all_miro_boards_245.json", "r", encoding="utf-8") as f:
    boards = json.load(f)

print(f"Loaded {len(boards)} boards. Searching for item 3074457361910143385...")

# We know board_id format
target_id = "3074457361910143385"

for idx, b in enumerate(boards):
    bid = b["id"]
    name = b["name"]
    # Quick check: boards with 'sketch', 'course', 'workshop', 'product', 'design', 'domestika', etc.
    # Check all boards
    url = f"https://api.miro.com/v2/boards/{bid}/items?limit=50"
    try:
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req) as resp:
            data = json.load(resp)
            for it in data.get("data", []):
                if it.get("id") == target_id:
                    print(f"\n>>> FOUND in board {name} ({bid}) <<<\n")
                    sys.exit(0)
    except Exception as e:
        pass
    if (idx + 1) % 25 == 0:
        print(f"Checked {idx+1}/{len(boards)} boards...")
    time.sleep(0.05)

print("Checked all first-page items of 245 boards.")
