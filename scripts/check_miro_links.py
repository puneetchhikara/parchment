import urllib.request, json

TOKEN = 'eyJtaXJvLm9yaWdpbiI6ImV1MDEifQ_nvuvcO-pmoiV5jfSVd8uowHbkL4'
HEADERS = {'Authorization': f'Bearer {TOKEN}', 'Accept': 'application/json'}

boards = {
    'Sketching': 'o9J_ly1IEaQ=',
    'UX Design Course': 'uXjVP4vJQrM=',
    'Designing Your Life': 'uXjVOO0Rex4=',
    'Portfolio Bootcamp': 'o9J_l69xTso='
}

for bname, bid in boards.items():
    url = f'https://api.miro.com/v2/boards/{bid}/items?limit=50'
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=15) as r:
        d = json.load(r)
    items = d.get('data', [])
    links = [it for it in items if it.get('type') in ('embed', 'preview')]
    print(f'*** {bname} *** found {len(links)} links in page')
    for l in links[:6]:
        geom = l.get('geometry') or {}
        w = geom.get('width')
        h = geom.get('height')
        aspect = (w / h) if (w and h) else None
        title = (l.get('data') or {}).get('title') or ''
        asp_str = f'{aspect:.3f}' if aspect else 'None'
        print(f"  {l.get('type')} id={l['id']} w={w} h={h} aspect={asp_str} title={title[:35]}")
