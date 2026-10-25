import json
import urllib.request

token = "eyJtaXJvLm9yaWdpbiI6ImV1MDEifQ_nvuvcO-pmoiV5jfSVd8uowHbkL4"
headers = {"Authorization": f"Bearer {token}", "Accept": "application/json"}

board_id = "o9J_ly1IEaQ=" # Sketching
url = f"https://api.miro.com/v2/boards/{board_id}/items?limit=50"
req = urllib.request.Request(url, headers=headers)
with urllib.request.urlopen(req) as resp:
    data = json.load(resp)
    items = data.get("data", [])
    print(f"Total: {data.get('total')}, Page count: {len(items)}")
    types = {}
    for it in items:
        t = it.get("type")
        types[t] = types.get(t, 0) + 1
    print("Types:", types)
    for it in items[:25]:
        it_id = it.get("id")
        t = it.get("type")
        d = it.get("data", {})
        title = d.get("title") or d.get("content") or d.get("url") or ""
        print(f"[{t}] {it_id}: {title[:80]}")
