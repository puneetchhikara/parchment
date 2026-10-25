import json
import urllib.request
import sys

token = "eyJtaXJvLm9yaWdpbiI6ImV1MDEifQ_nvuvcO-pmoiV5jfSVd8uowHbkL4"
headers = {"Authorization": f"Bearer {token}", "Accept": "application/json"}

with open("c:/Users/admin/Documents/AntiGravity Projects/Parchment/scripts/all_miro_boards.json", "r", encoding="utf-8") as f:
    boards = json.load(f)

print(f"Searching across {len(boards)} Miro boards...")

target_item_ids = ["3074457361910143385", "3458764520061449749", "3458764520562517379"]

for b in boards:
    b_id = b["id"]
    b_name = b.get("name", "")
    # Check if name looks relevant
    print(f"Checking board '{b_name}' ({b_id})...")
    try:
        url = f"https://api.miro.com/v2/boards/{b_id}/items?limit=10"
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req) as resp:
            data = json.load(resp)
            items = data.get("data", [])
            for it in items:
                it_id = str(it.get("id"))
                if it_id in target_item_ids:
                    print(f"\n>>> FOUND TARGET ITEM in board: '{b_name}' (ID: {b_id})! <<<\n")
    except Exception as e:
        print(f"  Error on board {b_id}: {e}")
