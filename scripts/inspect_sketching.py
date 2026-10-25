import json
import urllib.request

token = 'eyJtaXJvLm9yaWdpbiI6ImV1MDEifQ_nvuvcO-pmoiV5jfSVd8uowHbkL4'
headers = {'Authorization': f'Bearer {token}', 'Accept': 'application/json'}

items = []
offset = 0
limit = 50
while True:
    url = f'https://api.miro.com/v2/boards/o9J_ly1IEaQ=/items?limit={limit}&offset={offset}'
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req) as resp:
        data = json.load(resp)
        batch = data.get('data', [])
        if not batch:
            break
        items.extend(batch)
        offset += len(batch)
        if offset >= data.get('total', 0):
            break

print(f'Fetched {len(items)} items')
for it in items:
    t = it.get('type')
    it_id = it.get('id')
    p = it.get('parent', {}).get('id')
    geom = it.get('geometry') or {}
    pos = it.get('position') or {}
    d = it.get('data') or {}
    summary = d.get('title') or d.get('content') or d.get('url') or d.get('imageUrl') or ''
    px = pos.get('x', 0) or 0
    py = pos.get('y', 0) or 0
    gw = geom.get('width', 0) or 0
    gh = geom.get('height', 0) or 0
    print(f"{it_id} | {t:10} | p:{p} | pos:({px:.1f}, {py:.1f}) | geom:({gw:.1f}, {gh:.1f}) | {summary[:60]}")

