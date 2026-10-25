import json

for bname in ['Sketching', 'UX Design Course', 'Portfolio Bootcamp', 'Designing Your Life']:
    p = rf'C:\Users\admin\Documents\Parchment\Courses\{bname}.parchment'
    d = json.load(open(p, 'r', encoding='utf-8'))
    shapes = d.get('shapes', [])
    bms = [s for s in shapes if s['type'] == 'bookmark']
    print(f'*** {bname} ({len(bms)} bookmarks) ***')
    for b in bms[:6]:
        w = b['props'].get('w')
        h = b['props'].get('h')
        aspect = round(w / h, 3) if w and h else None
        url = (b['props'].get('url') or '')[:35]
        print(f"  id={b['id']} w={w} h={h} aspect={aspect} url={url}")
