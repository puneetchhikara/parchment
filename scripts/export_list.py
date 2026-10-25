import json
with open('c:/Users/admin/Documents/AntiGravity Projects/Parchment/scripts/all_miro_boards_245.json', 'r', encoding='utf-8') as f:
    boards = json.load(f)

with open('c:/Users/admin/Documents/AntiGravity Projects/Parchment/scripts/board_list.txt', 'w', encoding='utf-8') as out:
    for idx, b in enumerate(boards):
        out.write(f"{idx+1}: {b['id']} | {b['name']}\n")
print(f"Wrote {len(boards)} boards to board_list.txt")
