"""Load configuration BEFORE anything imports the Dapr SDK.

The Dapr SDK reads DAPR_GRPC_ENDPOINT / DAPR_API_TOKEN at import time, so every
entry point imports this module first.
"""
import os
from pathlib import Path

from dotenv import load_dotenv

BACKEND = Path(__file__).resolve().parent.parent
ROOT = BACKEND.parent
for candidate in (BACKEND / ".env", ROOT / ".env", ROOT.parent / ".env"):
    if candidate.exists():
        load_dotenv(candidate, override=True)

DATA = Path(os.environ.get("PHOENIX_DATA", BACKEND / "data")).resolve()
DATA.mkdir(parents=True, exist_ok=True)
(DATA / "graphs").mkdir(exist_ok=True)
(DATA / "logs").mkdir(exist_ok=True)

MODEL = os.environ.get("PHOENIX_MODEL", "gpt-6.3-astra")
REASONING_EFFORT = os.environ.get("PHOENIX_REASONING_EFFORT", "low")
MIN_STEP_SECS = float(os.environ.get("PHOENIX_MIN_STEP_SECS", "2.5"))
RESURRECT_SECS = float(os.environ.get("PHOENIX_RESURRECT_SECS", "3"))
PARTITION_SECS = float(os.environ.get("PHOENIX_PARTITION_SECS", "12"))
DATASET_PRICE = float(os.environ.get("PHOENIX_DATASET_PRICE", "0.50"))
APP_ID = os.environ.get("DAPR_APP_ID", "") or "phoenix"
GRPC = os.environ.get("DAPR_GRPC_ENDPOINT", "")
