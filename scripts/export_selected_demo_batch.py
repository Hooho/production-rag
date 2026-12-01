import sys, os, json, urllib.request

sys.path.insert(0, "/app")
from app.auth import create_access_token
from scripts.demo_scrub import scrub

token = create_access_token("admin", os.environ["JWT_SECRET"])


def get(path, emit=True):
    request = urllib.request.Request(
        "http://127.0.0.1:8000" + path, headers={"Authorization": "Bearer " + token}
    )
    with urllib.request.urlopen(request, timeout=120) as response:
        value = json.load(response)
    if emit:
        print(
            json.dumps({"path": path, "value": scrub(value)}, ensure_ascii=False),
            flush=True,
        )
    return value


batch_id = sys.argv[1] if len(sys.argv) > 1 else "20261117-163603-966209"
batch = get("/eval/batches/" + batch_id)
ids = {run["id"] for run in batch["runs"] if run}
for id in ids:
    get("/eval/runs/" + id)
listing = get("/eval/runs", emit=False)
print(
    json.dumps(
        {
            "path": "$selected-list",
            "value": scrub(
                {
                    **listing,
                    "runs": [run for run in listing["runs"] if run["id"] in ids],
                    "running": None,
                }
            ),
        },
        ensure_ascii=False,
    )
)
