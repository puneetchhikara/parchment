import json
import urllib.request

token = "eyJtaXJvLm9yaWdpbiI6ImV1MDEifQ_nvuvcO-pmoiV5jfSVd8uowHbkL4"
headers = {"Authorization": f"Bearer {token}", "Accept": "application/json"}

for b_id in ["uXjVEbVDfHk=", "uXjVP4vJQrM="]:
    url = f"https://api.miro.com/v2/boards/{b_id}"
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req) as resp:
        data = json.load(resp)
        print(f"Board {b_id} ({data.get('name')}):")
        print("  team:", data.get("team"))
        print("  project:", data.get("project"))
        print("  currentUserPermission:", data.get("currentUserPermission"))
