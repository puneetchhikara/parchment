import json

with open("c:/Users/admin/Documents/AntiGravity Projects/Parchment/scripts/all_miro_boards_245.json", "r", encoding="utf-8") as f:
    boards = json.load(f)

for b in boards:
    desc = b.get("description", "") or ""
    name = b.get("name", "") or ""
    comb = (name + " " + desc).lower()
    if any(k in comb for k in ["unit", "fran", "molina", "marker", "ideation", "render"]):
        print(f"ID: {b['id']} | Name: '{name}' | Desc: '{desc}'")
