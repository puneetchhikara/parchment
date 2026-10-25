import json
import urllib.request
import sys

token = "eyJtaXJvLm9yaWdpbiI6ImV1MDEifQ_nvuvcO-pmoiV5jfSVd8uowHbkL4"
headers = {"Authorization": f"Bearer {token}", "Accept": "application/json"}

with open("c:/Users/admin/Documents/AntiGravity Projects/Parchment/scripts/all_miro_boards.json", "r", encoding="utf-8") as f:
    boards = json.load(f)

target = "3074457361910143385"
found_board = None

for idx, b in enumerate(boards):
    b_id = b["id"]
    b_name = b.get("name", "")
    sys.stdout.write(f"[{idx+1}/{len(boards)}] Checking {b_name} ({b_id})...\n")
    sys.stdout.flush()
    try:
        url = f"https://api.miro.com/v2/boards/{b_id}/items?limit=50"
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req) as resp:
            data = json.load(resp)
            for it in data.get("data", []):
                if it.get("id") == target:
                    print(f"\n**************************************************")
                    print(f"FOUND! Board: '{b_name}' | ID: {b_id}")
                    print(f"**************************************************\n")
                    found_board = b
                    break
        if found_board:
            break
    except Exception as e:
        print(f"  Error: {e}")

if not found_board:
    print("Item not found in first 50 items of any board. Let's search all items in likely boards.")
