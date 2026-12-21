import json
from pathlib import Path
from typing import Any

DEMO_DATA_DIR = Path(__file__).resolve().parents[2] / "demo_data"
SCENARIOS_FILENAME = "scenarios.json"


def load_demo_scenarios(demo_dir: Path | None = None) -> dict[str, Any]:
    directory = demo_dir or DEMO_DATA_DIR
    path = directory / SCENARIOS_FILENAME
    if not path.exists():
        return {"description": "No demonstration dataset loaded.", "scenarios": []}

    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {"description": "Demonstration dataset could not be loaded.", "scenarios": []}

    return payload if isinstance(payload, dict) else {
        "description": "Invalid demonstration dataset.",
        "scenarios": [],
    }
