import urllib.request
import json
import os

url = "https://raw.githubusercontent.com/sab94/indian-states-and-districts/master/states-and-districts.json"
try:
    ur = urllib.request.urlopen(url)
    data = json.loads(ur.read())
    districts = [d for state in data["states"] for d in state["districts"]]
    os.makedirs("data", exist_ok=True)
    with open("data/districts.json", "w") as f:
        json.dump(districts, f)
    print(f"Saved {len(districts)} districts.")
except Exception as e:
    print(f"Failed: {str(e)}")
