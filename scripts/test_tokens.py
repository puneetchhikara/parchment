import json
import urllib.request

tokens = [
    ("mcp_token", "eyJtaXJvLm9yaWdpbiI6ImV1MDEifQ_3P_f30zw8nP9LQyRY5XzB4mKZi8"),
    ("scratch_token", "eyJtaXJvLm9yaWdpbiI6ImV1MDEifQ_nvuvcO-pmoiV5jfSVd8uowHbkL4")
]

for label, tok in tokens:
    print(f"\n=== Testing {label} ===")
    headers = {"Authorization": f"Bearer {tok}", "Accept": "application/json"}
    cursor = None
    all_b = []
    try:
        while True:
            url = "https://api.miro.com/v2/boards?limit=50" + (f"&cursor={cursor}" if cursor else "")
            req = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(req) as resp:
                data = json.load(resp)
                boards = data.get("data", [])
                all_b.extend(boards)
                cursor = data.get("cursor")
                if not cursor or not boards:
                    break
        print(f"Total boards: {len(all_b)}")
        for b in all_b:
            print(f"- ID: {b.get('id')} | Name: '{b.get('name')}'")
    except Exception as e:
        print("Error:", e)
