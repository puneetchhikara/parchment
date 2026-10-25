import urllib.request, json
TOKEN = 'eyJtaXJvLm9yaWdpbiI6ImV1MDEifQ_nvuvcO-pmoiV5jfSVd8uowHbkL4'
HEADERS = {'Authorization': f'Bearer {TOKEN}', 'Accept': 'application/json'}

url = 'https://api.miro.com/v2/boards/o9J_ly1IEaQ=/items?limit=50'
req = urllib.request.Request(url, headers=HEADERS)
with urllib.request.urlopen(req, timeout=10) as r:
    data = json.load(r)

for it in data.get('data', []):
    t = json.dumps(it)
    if 'Photoshop' in t or 'HANDY' in t or 'Handy' in t or 'Hugh Jackman' in t or 'Primitives' in t or 'PAINTING' in t:
        print('ITEM ID:', it['id'], 'TYPE:', it.get('type'))
        print('  geometry:', it.get('geometry'))
        print('  position:', it.get('position'))
        print('  data title:', it.get('data', {}).get('title'))
        print('  data url:', it.get('data', {}).get('url'))
