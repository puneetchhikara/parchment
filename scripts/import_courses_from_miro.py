import os
import re
import sys
import json
import time
import urllib.request
import urllib.parse
from html import unescape
from concurrent.futures import ThreadPoolExecutor, as_completed

TOKEN = "eyJtaXJvLm9yaWdpbiI6ImV1MDEifQ_nvuvcO-pmoiV5jfSVd8uowHbkL4"
HEADERS = {"Authorization": f"Bearer {TOKEN}", "Accept": "application/json"}
PARCHMENT_DIR = r"C:\Users\admin\Documents\Parchment"

def api_get(url, max_retries=3):
    for attempt in range(max_retries):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=30) as resp:
                return json.load(resp)
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504) and attempt < max_retries - 1:
                time.sleep(1.5 * (attempt + 1))
                continue
            raise
        except Exception:
            if attempt < max_retries - 1:
                time.sleep(1.5 * (attempt + 1))
                continue
            raise

def clean_html(raw):
    if not raw:
        return ""
    text = str(raw)
    text = re.sub(r'<br\s*/?>', '\n', text, flags=re.IGNORECASE)
    text = re.sub(r'</p>', '\n', text, flags=re.IGNORECASE)
    text = re.sub(r'</div>', '\n', text, flags=re.IGNORECASE)
    text = re.sub(r'<[^>]+>', '', text)
    text = unescape(text)
    return text.strip()

def to_richtext(text):
    if not text:
        return {"type": "doc", "content": [{"type": "paragraph"}]}
    lines = text.split("\n")
    content = []
    for line in lines:
        t = line.strip()
        if not t:
            content.append({"type": "paragraph"})
        else:
            content.append({"type": "paragraph", "content": [{"type": "text", "text": t}]})
    return {"type": "doc", "content": content if content else [{"type": "paragraph"}]}

def map_align(val, default="start"):
    if not val:
        return default
    v = str(val).lower().strip()
    if v in ("left", "start"):
        return "start"
    if v in ("center", "middle"):
        return "middle"
    if v in ("right", "end"):
        return "end"
    return default

def map_color(c):
    if not c:
        return "yellow"
    c = str(c).lower().replace(" ", "").replace("_", "")
    if any(k in c for k in ["blue", "cyan", "sky"]):
        return "light-blue"
    if any(k in c for k in ["green", "mint"]):
        return "light-green"
    if any(k in c for k in ["red", "pink", "rose"]):
        return "light-red"
    if any(k in c for k in ["orange", "peach"]):
        return "orange"
    if any(k in c for k in ["violet", "purple", "lavender"]):
        return "light-violet"
    if any(k in c for k in ["yellow"]):
        return "yellow"
    if any(k in c for k in ["grey", "gray", "silver"]):
        return "grey"
    if any(k in c for k in ["black", "dark"]):
        return "black"
    return "yellow"

def download_file_direct(signed_url, save_path):
    if os.path.exists(save_path) and os.path.getsize(save_path) > 0:
        return True
    try:
        urllib.request.urlretrieve(signed_url, save_path)
        return True
    except Exception:
        return False

def resolve_and_download_resource(resource_url, save_path, link_url=None):
    if os.path.exists(save_path) and os.path.getsize(save_path) > 3000:
        return True
    os.makedirs(os.path.dirname(save_path), exist_ok=True)
    
    # 1. High-res YouTube thumbnail fetcher
    if link_url:
        m = re.search(r'(?:v=|\/)([0-9A-Za-z_-]{11})', link_url)
        if m:
            vid = m.group(1)
            for qual in ['maxresdefault.jpg', 'sddefault.jpg', 'hqdefault.jpg']:
                yt_url = f'https://img.youtube.com/vi/{vid}/{qual}'
                try:
                    req = urllib.request.Request(yt_url, headers={'User-Agent': 'Mozilla/5.0'})
                    with urllib.request.urlopen(req, timeout=5) as r:
                        content = r.read()
                        if len(content) > 3000:
                            with open(save_path, 'wb') as f:
                                f.write(content)
                            return True
                except Exception:
                    pass

    if not resource_url:
        return False

    # 2. Try original Miro resource first
    orig_url = resource_url
    if "format=preview" in orig_url:
        orig_url = orig_url.replace("format=preview", "format=original")
    
    signed_url = None
    try:
        data = api_get(orig_url)
        signed_url = data.get("url")
    except Exception:
        pass

    if not signed_url and "format=original" in orig_url:
        try:
            prev_url = orig_url.replace("format=original", "format=preview")
            data = api_get(prev_url)
            signed_url = data.get("url")
        except Exception:
            pass

    if not signed_url:
        return False

    return download_file_direct(signed_url, save_path)

def estimate_text_height(clean_text, font_size_px, width):
    if not clean_text:
        return 28.0
    lines = clean_text.split('\n')
    if font_size_px >= 56:
        line_height = 50.0
        char_width = 18.0
    elif font_size_px >= 32:
        line_height = 36.0
        char_width = 13.0
    elif font_size_px >= 18:
        line_height = 26.0
        char_width = 9.5
    else:
        line_height = 20.0
        char_width = 7.5

    w_box = max(width, 40.0)
    total_lines = 0
    for line in lines:
        line_len = len(line)
        if line_len == 0:
            total_lines += 1
        else:
            visual_lines = max(1, int((line_len * char_width + w_box - 1) // w_box))
            total_lines += visual_lines

    return max(line_height, total_lines * line_height)

def generate_svg_thumbnail(shapes):
    if not shapes:
        return None
    min_x = min(s.get("x", 0) for s in shapes)
    min_y = min(s.get("y", 0) for s in shapes)
    max_x = max(s.get("x", 0) + (s.get("props", {}).get("w") or 200) for s in shapes)
    max_y = max(s.get("y", 0) + (s.get("props", {}).get("h") or 200) for s in shapes)
    
    w = max(max_x - min_x, 400)
    h = max(max_y - min_y, 240)
    pad_x = max(w * 0.1, 40)
    pad_y = max(h * 0.1, 40)
    vx = min_x - pad_x
    vy = min_y - pad_y
    vw = w + pad_x * 2
    vh = h + pad_y * 2
    
    col_map = {
        'yellow': '#fef08a', 'light-blue': '#bae6fd', 'light-green': '#bbf7d0',
        'light-red': '#fbcfe8', 'orange': '#fed7aa', 'light-violet': '#e9d5ff',
        'grey': '#e2e8f0', 'black': '#334155'
    }
    
    elements = []
    for s in shapes[:150]:
        sx = s.get("x", 0)
        sy = s.get("y", 0)
        sw = s.get("props", {}).get("w", 180)
        sh = s.get("props", {}).get("h", 180)
        stype = s.get("type")
        if stype in ("note", "geo"):
            c = col_map.get(s.get("props", {}).get("color"), "#fef08a")
            is_semi = s.get("props", {}).get("fill") == "semi"
            fill_op = "0.4" if is_semi else "1.0"
            elements.append(f'<rect x="{sx}" y="{sy}" width="{sw}" height="{sh}" rx="6" fill="{c}" fill-opacity="{fill_op}"/>')
        elif stype == "frame":
            elements.append(f'<rect x="{sx}" y="{sy}" width="{sw}" height="{sh}" rx="4" fill="none" stroke="#64748b" stroke-width="3" stroke-dasharray="6 6"/>')
        elif stype == "image":
            elements.append(f'<rect x="{sx}" y="{sy}" width="{sw}" height="{sh}" rx="4" fill="#3b82f6" fill-opacity="0.25" stroke="#60a5fa" stroke-width="2"/>')
        elif stype == "bookmark":
            elements.append(f'<rect x="{sx}" y="{sy}" width="{sw}" height="{sh}" rx="8" fill="#1e293b" stroke="#475569" stroke-width="2"/>')
        elif stype == "text":
            elements.append(f'<rect x="{sx}" y="{sy}" width="{min(sw, 300)}" height="28" rx="4" fill="#94a3b8" fill-opacity="0.5"/>')
        else:
            elements.append(f'<rect x="{sx}" y="{sy}" width="{sw}" height="{sh}" rx="6" fill="#64748b" fill-opacity="0.2"/>')
            
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vx} {vy} {vw} {vh}" width="340" height="{int(340 * vh / vw)}"><rect x="{vx}" y="{vy}" width="{vw}" height="{vh}" fill="#18181b"/>{"".join(elements)}</svg>'
    return "data:image/svg+xml;utf8," + urllib.parse.quote(svg)

def import_board(board_name, board_id):
    print(f"\n==========================================")
    print(f"Importing {board_name} (Miro ID: {board_id})...")
    print(f"==========================================")
    
    # 1. Fetch all items using cursor pagination
    all_items = []
    next_url = f"https://api.miro.com/v2/boards/{board_id}/items?limit=50"
    page_count = 0
    while next_url:
        page_count += 1
        data = api_get(next_url)
        batch = data.get("data", [])
        all_items.extend(batch)
        print(f"  Page {page_count}: +{len(batch)} items (total so far: {len(all_items)})")
        next_url = data.get("links", {}).get("next")

    print(f"Total items fetched from Miro: {len(all_items)}")
    
    # 2. Check for legacy preview widgets using v1 API if needed
    preview_items = [it for it in all_items if it.get("type") == "preview"]
    v1_lookup = {}
    if preview_items:
        print(f"  Found {len(preview_items)} preview items. Fetching Miro v1 widgets for rich link titles/URLs...")
        try:
            v1_data = api_get(f"https://api.miro.com/v1/boards/{board_id}/widgets")
            for w in v1_data.get("data", []):
                v1_lookup[w.get("id")] = w
            print(f"  Loaded {len(v1_lookup)} v1 widget records")
        except Exception as e:
            print(f"  Could not load v1 widgets: {e}")

    # 3. Index frames first for coordinate transforms
    frames_dict = {}
    for it in all_items:
        if it.get("type") == "frame":
            f_id = it.get("id")
            pos = it.get("position") or {}
            geom = it.get("geometry") or {}
            fw = geom.get("width") or 800
            fh = geom.get("height") or 600
            fx = pos.get("x", 0) or 0
            fy = pos.get("y", 0) or 0
            ftl_x = fx - fw / 2.0
            ftl_y = fy - fh / 2.0
            frames_dict[f_id] = {
                "item": it,
                "tl_x": ftl_x,
                "tl_y": ftl_y,
                "w": fw,
                "h": fh
            }

    # 4. Resolve absolute coordinates
    raw_items_with_coords = []
    attachments_dir = os.path.join(PARCHMENT_DIR, "Courses", "attachments", board_name)
    os.makedirs(attachments_dir, exist_ok=True)

    # Queue downloads for images, embeds, documents
    download_tasks = []

    for it in all_items:
        it_id = it.get("id")
        itype = it.get("type")
        pos = it.get("position") or {}
        geom = it.get("geometry") or {}
        data = it.get("data") or {}
        style = it.get("style") or {}
        parent_id = it.get("parent", {}).get("id")

        gw = geom.get("width") or (300 if itype in ("frame", "image", "embed", "preview") else 200)
        gh = geom.get("height") or (200 if itype in ("frame", "image", "embed", "preview") else 150)
        px = pos.get("x", 0) or 0
        py = pos.get("y", 0) or 0
        rel_to = pos.get("relativeTo")

        if itype == "text":
            raw_c = data.get("content", "")
            clean_txt = clean_html(raw_c)
            try:
                f_sz = int(style.get("fontSize", 16))
            except Exception:
                f_sz = 16
            gh = estimate_text_height(clean_txt, f_sz, gw)

        if rel_to == "parent_top_left" and parent_id and parent_id in frames_dict:
            parent_frame = frames_dict[parent_id]
            cx = parent_frame["tl_x"] + px
            cy = parent_frame["tl_y"] + py
            tl_x = cx - gw / 2.0
            tl_y = cy - gh / 2.0
        else:
            tl_x = px - gw / 2.0
            tl_y = py - gh / 2.0

        raw_items_with_coords.append({
            "id": it_id,
            "type": itype,
            "raw": it,
            "tl_x": tl_x,
            "tl_y": tl_y,
            "w": gw,
            "h": gh,
            "data": data,
            "style": style,
            "parent_id": parent_id
        })

        # Check for downloadable resources
        if itype == "image" and data.get("imageUrl"):
            fpath = os.path.join(attachments_dir, f"image_{it_id}.jpg")
            download_tasks.append((data["imageUrl"], fpath, None))
        elif itype == "embed":
            fpath = os.path.join(attachments_dir, f"thumb_{it_id}.jpg")
            download_tasks.append((data.get("previewUrl", ""), fpath, data.get("url", "")))
        elif itype == "preview":
            v1_rec = v1_lookup.get(it_id, {})
            u = v1_rec.get("url") or data.get("url", "")
            fpath = os.path.join(attachments_dir, f"thumb_{it_id}.jpg")
            download_tasks.append((data.get("previewUrl", ""), fpath, u))
        elif itype == "document" and data.get("documentUrl"):
            title = data.get("title") or f"doc_{it_id}.pdf"
            fpath = os.path.join(attachments_dir, title)
            download_tasks.append((data["documentUrl"], fpath, None))

    if not raw_items_with_coords:
        print(f"Warning: No items found for board {board_name}")
        return

    # 5. Parallel download attachments
    if download_tasks:
        print(f"  Downloading {len(download_tasks)} media resources with 8 threads...")
        t_start = time.time()
        success_count = 0
        with ThreadPoolExecutor(max_workers=8) as executor:
            future_to_url = {
                executor.submit(resolve_and_download_resource, item[0], item[1], item[2]): item[1]
                for item in download_tasks
            }
            for future in as_completed(future_to_url):
                try:
                    if future.result():
                        success_count += 1
                except Exception:
                    pass
        print(f"  Completed {success_count}/{len(download_tasks)} downloads in {time.time() - t_start:.1f}s")

    # 6. Filter out stray empty outliers and normalize coordinates
    if len(raw_items_with_coords) > 10:
        all_xs = sorted([r["tl_x"] for r in raw_items_with_coords])
        cleaned_raw_items = []
        for r in raw_items_with_coords:
            clean_txt = clean_html(r["data"].get("content", ""))
            has_media = bool(r["data"].get("imageUrl") or r["data"].get("previewUrl") or r["data"].get("documentUrl") or r["data"].get("url"))
            title = r["data"].get("title") or ""
            # If shape is empty and not a frame, check if it's an extreme outlier
            if not clean_txt and not has_media and not title and r["type"] != "frame":
                x_pos = r["tl_x"]
                closest_dist = min((abs(x_pos - ox) for ox in all_xs if ox != x_pos), default=0)
                if closest_dist > 50000:
                    print(f"  [Notice] Dropping empty isolated outlier item {r['id']} at ({r['tl_x']:.1f}, {r['tl_y']:.1f}) (distance to nearest shape: {closest_dist:.1f}px)")
                    continue
            cleaned_raw_items.append(r)
        raw_items_with_coords = cleaned_raw_items

    min_x = min(r["tl_x"] for r in raw_items_with_coords)
    min_y = min(r["tl_y"] for r in raw_items_with_coords)
    max_x = max(r["tl_x"] + r["w"] for r in raw_items_with_coords)
    max_y = max(r["tl_y"] + r["h"] for r in raw_items_with_coords)

    shift_x = 100.0 - min_x
    shift_y = 100.0 - min_y

    shapes = []
    assets = []
    store = {
        "document:document": {
            "gridSize": 10,
            "name": board_name,
            "meta": {},
            "id": "document:document",
            "typeName": "document"
        },
        "page:page": {
            "meta": {},
            "id": "page:page",
            "name": "Page 1",
            "index": "a1",
            "typeName": "page"
        }
    }

    frame_items = [r for r in raw_items_with_coords if r["type"] == "frame"]
    content_items = [r for r in raw_items_with_coords if r["type"] != "frame"]

    # 7. Add Frames with LOWEST index (a1000...)
    for idx_num, r in enumerate(frame_items, start=1000):
        it_id = r["id"]
        shape_id = f"shape:{it_id}"
        x = round(r["tl_x"] + shift_x, 1)
        y = round(r["tl_y"] + shift_y, 1)
        w = round(r["w"], 1)
        h = round(r["h"], 1)
        title = r["data"].get("title") or "Frame"

        shape = {
            "id": shape_id,
            "typeName": "shape",
            "type": "frame",
            "x": x,
            "y": y,
            "rotation": 0,
            "index": f"a{idx_num}",
            "parentId": "page:page",
            "isLocked": False,
            "opacity": 1,
            "props": {
                "w": max(w, 100),
                "h": max(h, 100),
                "name": title,
                "color": "black"
            },
            "meta": {}
        }
        shapes.append(shape)
        store[shape_id] = shape

    # 8. Add Content with HIGHER index (b1000...)
    for idx_num, r in enumerate(content_items, start=1000):
        it_id = r["id"]
        itype = r["type"]
        shape_id = f"shape:{it_id}"
        x = round(r["tl_x"] + shift_x, 1)
        y = round(r["tl_y"] + shift_y, 1)
        w = round(r["w"], 1)
        h = round(r["h"], 1)
        idx = f"b{idx_num}"

        if itype == "sticky_note":
            raw_content = r["data"].get("content", "")
            clean = clean_html(raw_content)
            fill_col = r["style"].get("fillColor", "yellow")
            tldraw_col = map_color(fill_col)
            align_val = map_align(r["style"].get("textAlign"), default="middle")
            valign_val = map_align(r["style"].get("textAlignVertical"), default="middle")
            
            # Check if square or rectangular:
            # In Miro, sticky notes often have explicit rectangular geometry (e.g. 170x110, 307x200).
            # In tldraw, 'note' shapes have no w/h props and are hardcoded 200x200 squares.
            # For rectangular sticky notes (or notes with non-standard dimensions), use 'geo' rectangle
            # so exact dimensions from Miro are preserved without vertical/horizontal clumping.
            is_standard_square = abs(w - 200) <= 20 and abs(h - 200) <= 20 and r["data"].get("shape") != "rectangle"
            
            if is_standard_square:
                shape = {
                    "id": shape_id,
                    "typeName": "shape",
                    "type": "note",
                    "x": x,
                    "y": y,
                    "rotation": 0,
                    "index": idx,
                    "parentId": "page:page",
                    "isLocked": False,
                    "opacity": 1,
                    "props": {
                        "color": tldraw_col,
                        "labelColor": "black",
                        "size": "m" if len(clean) < 60 else "s",
                        "font": "draw",
                        "fontSizeAdjustment": 0,
                        "align": align_val,
                        "verticalAlign": valign_val,
                        "growY": 0,
                        "url": "",
                        "richText": to_richtext(clean),
                        "scale": 1
                    },
                    "meta": {"originalFill": fill_col}
                }
            else:
                shape = {
                    "id": shape_id,
                    "typeName": "shape",
                    "type": "geo",
                    "x": x,
                    "y": y,
                    "rotation": 0,
                    "index": idx,
                    "parentId": "page:page",
                    "isLocked": False,
                    "opacity": 1,
                    "props": {
                        "geo": "rectangle",
                        "dash": "draw",
                        "url": "",
                        "w": max(w, 40),
                        "h": max(h, 40),
                        "growY": 0,
                        "scale": 1,
                        "labelColor": "black",
                        "color": tldraw_col,
                        "fill": "solid",
                        "size": "s" if h < 140 or len(clean) > 50 else "m",
                        "font": "draw",
                        "align": align_val,
                        "verticalAlign": valign_val,
                        "richText": to_richtext(clean)
                    },
                    "meta": {"originalFill": fill_col, "isSticky": True}
                }
            shapes.append(shape)
            store[shape_id] = shape

        elif itype == "text":
            raw_content = r["data"].get("content", "")
            clean = clean_html(raw_content)
            f_size = 16
            try:
                f_size = int(r["style"].get("fontSize", 16))
            except Exception:
                pass
            
            size_val = "xl" if f_size >= 56 else "l" if f_size >= 32 else "m" if f_size >= 18 else "s"
            align_val = map_align(r["style"].get("textAlign"), default="start")
            
            ff = (r.get("style", {}).get("fontFamily") or "").lower()
            if any(k in ff for k in ["serif", "abril", "playfair", "georgia", "times"]):
                font_val = "serif"
            elif any(k in ff for k in ["mono", "courier", "code"]):
                font_val = "mono"
            elif any(k in ff for k in ["bangers", "comic", "draw", "caveat"]):
                font_val = "draw"
            else:
                font_val = "sans"
            
            # If text is a short heading without newlines, ensure width is at least enough for single line
            if "\n" not in clean and 0 < len(clean) <= 30:
                char_w = 16 if size_val == "xl" else 12 if size_val == "l" else 9.5 if size_val == "m" else 8
                min_w = len(clean) * char_w + 16
                text_w = max(w, min_w)
            else:
                text_w = max(w, 40)
            
            shape = {
                "id": shape_id,
                "typeName": "shape",
                "type": "text",
                "x": x,
                "y": y,
                "rotation": 0,
                "index": idx,
                "parentId": "page:page",
                "isLocked": False,
                "opacity": 1,
                "props": {
                    "color": "black",
                    "size": size_val,
                    "font": font_val,
                    "textAlign": align_val,
                    "w": text_w,
                    "richText": to_richtext(clean),
                    "scale": 1,
                    "autoSize": False
                },
                "meta": {}
            }
            shapes.append(shape)
            store[shape_id] = shape

        elif itype == "image":
            asset_id = f"asset:{it_id}"
            file_name = f"image_{it_id}.jpg"
            rel_src = f"/api/asset?path=Courses/attachments/{urllib.parse.quote(board_name)}/{file_name}"

            asset = {
                "id": asset_id,
                "typeName": "asset",
                "type": "image",
                "props": {
                    "name": file_name,
                    "src": rel_src,
                    "w": max(w, 40),
                    "h": max(h, 40),
                    "mimeType": "image/jpeg",
                    "isAnimated": False
                },
                "meta": {}
            }
            shape = {
                "id": shape_id,
                "typeName": "shape",
                "type": "image",
                "x": x,
                "y": y,
                "rotation": 0,
                "index": idx,
                "parentId": "page:page",
                "isLocked": False,
                "opacity": 1,
                "props": {
                    "w": max(w, 40),
                    "h": max(h, 40),
                    "playing": True,
                    "url": "",
                    "assetId": asset_id,
                    "crop": None,
                    "flipX": False,
                    "flipY": False,
                    "altText": ""
                },
                "meta": {"originalSrc": rel_src, "fileName": file_name}
            }
            assets.append(asset)
            shapes.append(shape)
            store[asset_id] = asset
            store[shape_id] = shape

        elif itype == "embed":
            url = r["data"].get("url", "")
            title = r["data"].get("title") or "Video Embed"
            desc = r["data"].get("description") or ""
            prev_url = r["data"].get("previewUrl", "")
            asset_id = f"asset:{it_id}"
            img_src = ""

            if not url or not url.startswith("http"):
                shape = {
                    "id": shape_id,
                    "typeName": "shape",
                    "type": "geo",
                    "x": x,
                    "y": y,
                    "rotation": 0,
                    "index": idx,
                    "parentId": "page:page",
                    "isLocked": False,
                    "opacity": 1,
                    "props": {
                        "geo": "rectangle",
                        "dash": "draw",
                        "url": "",
                        "w": max(w, 200),
                        "h": max(h, 100),
                        "growY": 0,
                        "scale": 1,
                        "labelColor": "black",
                        "color": "grey",
                        "fill": "semi",
                        "size": "m",
                        "font": "draw",
                        "align": "middle",
                        "verticalAlign": "middle",
                        "richText": to_richtext(title)
                    },
                    "meta": {}
                }
                shapes.append(shape)
                store[shape_id] = shape
                continue

            thumb_file = f"thumb_{it_id}.jpg"
            thumb_path = os.path.join(attachments_dir, thumb_file)
            if os.path.exists(thumb_path) and os.path.getsize(thumb_path) > 0:
                img_src = f"/api/asset?path=Courses/attachments/{urllib.parse.quote(board_name)}/{thumb_file}"
            elif prev_url:
                img_src = f"/api/asset?path=Courses/attachments/{urllib.parse.quote(board_name)}/{thumb_file}"

            PORTRAIT_RATIO = 330.0 / 422.0  # Miro standard link card portrait ratio (~0.782)
            if w > h:
                # Convert landscape embed box to Miro portrait link card format
                card_h = max(h, 360.0)
                card_w = round(card_h * PORTRAIT_RATIO, 1)
                x = round(x + (w - card_w) / 2, 1)
                w = card_w
                h = card_h
            else:
                w = max(w, 280.0)
                h = round(w / PORTRAIT_RATIO, 1)

            asset = {
                "id": asset_id,
                "typeName": "asset",
                "type": "bookmark",
                "props": {
                    "src": url,
                    "title": title,
                    "description": desc,
                    "image": img_src,
                    "favicon": ""
                },
                "meta": {}
            }
            shape = {
                "id": shape_id,
                "typeName": "shape",
                "type": "bookmark",
                "x": x,
                "y": y,
                "rotation": 0,
                "index": idx,
                "parentId": "page:page",
                "isLocked": False,
                "opacity": 1,
                "props": {
                    "w": w,
                    "h": h,
                    "assetId": asset_id,
                    "url": url
                },
                "meta": {}
            }
            assets.append(asset)
            shapes.append(shape)
            store[asset_id] = asset
            store[shape_id] = shape

        elif itype == "preview":
            v1_rec = v1_lookup.get(it_id, {})
            url = v1_rec.get("url") or r["data"].get("url", "")
            title = v1_rec.get("title") or r["data"].get("title") or url or "Web Link"
            asset_id = f"asset:{it_id}"

            if not url or not url.startswith("http"):
                shape = {
                    "id": shape_id,
                    "typeName": "shape",
                    "type": "geo",
                    "x": x,
                    "y": y,
                    "rotation": 0,
                    "index": idx,
                    "parentId": "page:page",
                    "isLocked": False,
                    "opacity": 1,
                    "props": {
                        "geo": "rectangle",
                        "dash": "draw",
                        "url": "",
                        "w": max(w, 200),
                        "h": max(h, 100),
                        "growY": 0,
                        "scale": 1,
                        "labelColor": "black",
                        "color": "grey",
                        "fill": "semi",
                        "size": "m",
                        "font": "draw",
                        "align": "middle",
                        "verticalAlign": "middle",
                        "richText": to_richtext(title)
                    },
                    "meta": {}
                }
                shapes.append(shape)
                store[shape_id] = shape
                continue

            img_src = ""
            thumb_file = f"thumb_{it_id}.jpg"
            thumb_path = os.path.join(attachments_dir, thumb_file)
            if os.path.exists(thumb_path) and os.path.getsize(thumb_path) > 0:
                img_src = f"/api/asset?path=Courses/attachments/{urllib.parse.quote(board_name)}/{thumb_file}"
            elif r["data"].get("previewUrl"):
                img_src = f"/api/asset?path=Courses/attachments/{urllib.parse.quote(board_name)}/{thumb_file}"

            PORTRAIT_RATIO = 330.0 / 422.0  # Miro standard link card portrait ratio (~0.782)
            if w > h * 1.05:
                # Convert landscape to Miro portrait format
                card_h = max(h, 360.0)
                card_w = round(card_h * PORTRAIT_RATIO, 1)
                x = round(x + (w - card_w) / 2, 1)
                w = card_w
                h = card_h
            else:
                w = max(w, 280.0)
                h = round(w / PORTRAIT_RATIO, 1)

            asset = {
                "id": asset_id,
                "typeName": "asset",
                "type": "bookmark",
                "props": {
                    "src": url,
                    "title": title,
                    "description": v1_rec.get("description") or r["data"].get("description") or "",
                    "image": img_src,
                    "favicon": ""
                },
                "meta": {}
            }
            shape = {
                "id": shape_id,
                "typeName": "shape",
                "type": "bookmark",
                "x": x,
                "y": y,
                "rotation": 0,
                "index": idx,
                "parentId": "page:page",
                "isLocked": False,
                "opacity": 1,
                "props": {
                    "w": w,
                    "h": h,
                    "assetId": asset_id,
                    "url": url
                },
                "meta": {}
            }
            assets.append(asset)
            shapes.append(shape)
            store[asset_id] = asset
            store[shape_id] = shape

        elif itype == "document":
            title = r["data"].get("title") or f"Document_{it_id}.pdf"
            asset_id = f"asset:{it_id}"
            rel_src = f"/api/asset?path=Courses/attachments/{urllib.parse.quote(board_name)}/{urllib.parse.quote(title)}"

            asset = {
                "id": asset_id,
                "typeName": "asset",
                "type": "bookmark",
                "props": {
                    "src": rel_src,
                    "title": title,
                    "description": "PDF Document",
                    "image": "",
                    "favicon": ""
                },
                "meta": {}
            }
            shape = {
                "id": shape_id,
                "typeName": "shape",
                "type": "bookmark",
                "x": x,
                "y": y,
                "rotation": 0,
                "index": idx,
                "parentId": "page:page",
                "isLocked": False,
                "opacity": 1,
                "props": {
                    "w": max(w, 240),
                    "h": max(h, 180),
                    "assetId": asset_id,
                    "url": rel_src
                },
                "meta": {}
            }
            assets.append(asset)
            shapes.append(shape)
            store[asset_id] = asset
            store[shape_id] = shape

        elif itype in ("shape", "card", "mockup"):
            raw_content = r["data"].get("content", "")
            clean = clean_html(raw_content)
            fill_col = r["style"].get("fillColor", "grey")
            tldraw_col = map_color(fill_col)
            align_val = map_align(r["style"].get("textAlign"), default="middle")
            valign_val = map_align(r["style"].get("textAlignVertical"), default="middle")

            miro_shape = str(r["data"].get("shape") or "").lower()
            if any(k in miro_shape for k in ["circle", "oval", "ellipse"]):
                geo_val = "ellipse"
            elif any(k in miro_shape for k in ["rhombus", "diamond"]):
                geo_val = "diamond"
            elif "triangle" in miro_shape:
                geo_val = "triangle"
            else:
                geo_val = "rectangle"

            shape = {
                "id": shape_id,
                "typeName": "shape",
                "type": "geo",
                "x": x,
                "y": y,
                "rotation": 0,
                "index": idx,
                "parentId": "page:page",
                "isLocked": False,
                "opacity": 1,
                "props": {
                    "geo": geo_val,
                    "dash": "draw",
                    "url": "",
                    "w": max(w, 20),
                    "h": max(h, 20),
                    "growY": 0,
                    "scale": 1,
                    "labelColor": "black",
                    "color": tldraw_col,
                    "fill": "semi",
                    "size": "m" if h >= 60 else "s",
                    "font": "draw",
                    "align": align_val,
                    "verticalAlign": valign_val,
                    "richText": to_richtext(clean)
                },
                "meta": {}
            }
            shapes.append(shape)
            store[shape_id] = shape

        elif itype == "emoji":
            code = r["data"].get("code", "⭐")
            shape = {
                "id": shape_id,
                "typeName": "shape",
                "type": "text",
                "x": x,
                "y": y,
                "rotation": 0,
                "index": idx,
                "parentId": "page:page",
                "isLocked": False,
                "opacity": 1,
                "props": {
                    "color": "black",
                    "size": "l",
                    "font": "draw",
                    "textAlign": "middle",
                    "w": max(w, 60),
                    "richText": to_richtext(code),
                    "scale": 1,
                    "autoSize": False
                },
                "meta": {}
            }
            shapes.append(shape)
            store[shape_id] = shape

        else:
            # Fallback for paint / drawing / generic
            shape = {
                "id": shape_id,
                "typeName": "shape",
                "type": "geo",
                "x": x,
                "y": y,
                "rotation": 0,
                "index": idx,
                "parentId": "page:page",
                "isLocked": False,
                "opacity": 1,
                "props": {
                    "geo": "rectangle",
                    "dash": "draw",
                    "url": "",
                    "w": max(w, 60),
                    "h": max(h, 60),
                    "growY": 0,
                    "scale": 1,
                    "labelColor": "black",
                    "color": "grey",
                    "fill": "none",
                    "size": "s",
                    "font": "draw",
                    "align": "middle",
                    "verticalAlign": "middle",
                    "richText": to_richtext("")
                },
                "meta": {}
            }
            shapes.append(shape)
            store[shape_id] = shape

    # 9. Schema-compliance validation for tldraw
    valid_aligns = ("start", "middle", "end")
    for s in shapes:
        st = s.get("type")
        sp = s.get("props", {})
        if st == "text":
            if sp.get("textAlign") not in valid_aligns:
                sp["textAlign"] = "start"
            if "h" in sp:
                del sp["h"]
        elif st in ("note", "geo"):
            if sp.get("align") not in valid_aligns:
                sp["align"] = "middle"
            if sp.get("verticalAlign") not in valid_aligns:
                sp["verticalAlign"] = "middle"
        elif st == "bookmark":
            if not sp.get("url") or not str(sp.get("url")).strip():
                sp["url"] = "https://miro.com"

    # 10. Camera calculation: Focus on the starting section / top-left frame at readable zoom
    all_s_min_x = min(s["x"] for s in shapes)
    all_s_min_y = min(s["y"] for s in shapes)
    all_s_max_x = max(s["x"] + (s["props"].get("w") or 200) for s in shapes)
    all_s_max_y = max(s["y"] + (s["props"].get("h") or 200) for s in shapes)

    total_w = max(all_s_max_x - all_s_min_x, 400)
    total_h = max(all_s_max_y - all_s_min_y, 300)

    zoom_w = 1600.0 / (total_w + 400)
    zoom_h = 900.0 / (total_h + 400)
    cam_z = round(min(max(min(zoom_w, zoom_h), 0.05), 1.0), 4)
    center_x = (all_s_min_x + all_s_max_x) / 2.0
    center_y = (all_s_min_y + all_s_max_y) / 2.0
    cam_x = round(-(center_x - 800.0 / cam_z), 1)
    cam_y = round(-(center_y - 450.0 / cam_z), 1)

    # 10. Generate SVG thumbnail
    thumbnail = generate_svg_thumbnail(shapes)
    now = time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime())

    board_doc = {
        "space": "Courses",
        "title": board_name,
        "thumbnail": thumbnail,
        "shapes": shapes,
        "assets": assets,
        "snapshot": {
            "document": {
                "store": store,
                "schema": {
                    "schemaVersion": 2,
                    "sequences": {
                        "com.tldraw.store": 4,
                        "com.tldraw.asset": 1,
                        "com.tldraw.camera": 1,
                        "com.tldraw.document": 2,
                        "com.tldraw.instance": 25,
                        "com.tldraw.instance_page_state": 5,
                        "com.tldraw.page": 1,
                        "com.tldraw.instance_presence": 6,
                        "com.tldraw.pointer": 1,
                        "com.tldraw.shape": 4,
                        "com.tldraw.asset.bookmark": 2,
                        "com.tldraw.asset.image": 5,
                        "com.tldraw.asset.video": 5,
                        "com.tldraw.shape.group": 0,
                        "com.tldraw.shape.text": 3,
                        "com.tldraw.shape.draw": 2,
                        "com.tldraw.shape.geo": 10,
                        "com.tldraw.shape.line": 5,
                        "com.tldraw.shape.frame": 1,
                        "com.tldraw.shape.arrow": 6,
                        "com.tldraw.shape.highlight": 1,
                        "com.tldraw.shape.embed": 4,
                        "com.tldraw.shape.video": 4,
                        "com.tldraw.shape.note": 9,
                        "com.tldraw.shape.bookmark": 2,
                        "com.tldraw.shape.image": 5,
                        "com.tldraw.binding.arrow": 1
                    }
                }
            },
            "session": {
                "version": 0,
                "currentPageId": "page:page",
                "exportBackground": True,
                "isFocusMode": False,
                "isDebugMode": False,
                "isToolLocked": False,
                "isGridMode": False,
                "pageStates": [
                    {
                        "pageId": "page:page",
                        "camera": {"x": cam_x, "y": cam_y, "z": round(cam_z, 4)},
                        "selectedShapeIds": [],
                        "focusedGroupId": None
                    }
                ]
            }
        },
        "lastModified": now,
        "updatedAt": now
    }

    out_file = os.path.join(PARCHMENT_DIR, "Courses", f"{board_name}.parchment")
    bak_file = os.path.join(PARCHMENT_DIR, "Courses", f"{board_name}.parchment.bak")

    if os.path.exists(out_file):
        try:
            with open(out_file, "r", encoding="utf-8") as f:
                old_data = f.read()
            with open(bak_file, "w", encoding="utf-8") as f:
                f.write(old_data)
        except Exception:
            pass

    with open(out_file, "w", encoding="utf-8") as f:
        json.dump(board_doc, f, indent=2)

    print(f"  ==> Saved {board_name}.parchment: {len(shapes)} shapes, {len(assets)} assets to {out_file}!")

if __name__ == "__main__":
    target = sys.argv[1] if len(sys.argv) > 1 else "Sketching"
    boards = {
        "Sketching": "o9J_ly1IEaQ=",
        "UX Design Course": "uXjVP4vJQrM=",
        "Designing Your Life": "uXjVOO0Rex4=",
        "Portfolio Bootcamp": "o9J_l69xTso="
    }
    if target == "all":
        for bname, bid in boards.items():
            import_board(bname, bid)
    elif target in boards:
        import_board(target, boards[target])
    else:
        print(f"Unknown board {target}. Choose from: {list(boards.keys())} or 'all'")
