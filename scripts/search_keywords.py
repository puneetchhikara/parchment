import json

with open("c:/Users/admin/Documents/AntiGravity Projects/Parchment/scripts/all_miro_boards_245.json", "r", encoding="utf-8") as f:
    boards = json.load(f)

print(f"Total boards: {len(boards)}")
keywords = ["sketch", "workshop", "ideation", "visual", "course", "portfolio", "designing your life", "life", "bootcamp", "domestika", "fran", "molina"]

matched = []
for b in boards:
    name = b.get("name", "")
    n_lower = name.lower()
    for kw in keywords:
        if kw in n_lower:
            matched.append(b)
            break

print(f"Matched {len(matched)} boards:")
for b in matched:
    print(f"- ID: {b.get('id')} | Name: '{b.get('name')}'")
