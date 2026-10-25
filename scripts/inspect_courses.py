import json, glob, os

files = glob.glob(r'C:\Users\admin\Documents\Obsidian Vault\Courses\*.canvas')
for f in files:
    with open(f, 'r', encoding='utf-8') as fp:
        d = json.load(fp)
    print(f"\n*** {os.path.basename(f)} ***")
    nodes = d.get("nodes", [])
    print(f"Total nodes: {len(nodes)}")
    types = {}
    for n in nodes:
        types[n.get("type")] = types.get(n.get("type"), 0) + 1
    print("Types:", types)
    for n in nodes[:6]:
        nid = n.get("id")
        ntype = n.get("type")
        txt = str(n.get("text", "")).replace("\n", " ")[:90]
        fl = str(n.get("file", ""))
        lbl = str(n.get("label", ""))
        print(f"  [{ntype}] {nid} | {lbl} | {fl} | {txt}")
