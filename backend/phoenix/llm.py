"""Tiny OpenAI wrapper that returns usage + cost, with chaos hooks."""
from __future__ import annotations

import json
import re
import time

from openai import OpenAI

import os

from .env import MODEL, REASONING_EFFORT

# $ per 1M tokens (input, output)
PRICES = {
    "gpt-4.1-mini": (0.40, 1.60), "gpt-4.1": (2.00, 8.00), "gpt-4o-mini": (0.15, 0.60),
    "gpt-4.1-nano": (0.10, 0.40),
    # GPT-6 Astra list price ($10 in / $50 out per 1M). No separate published price for
    # gpt-6.3-astra was found, so it is assumed to match. Override with PHOENIX_PRICE_IN/OUT.
    "gpt-6-astra": (10.0, 50.0), "gpt-6.3-astra": (10.0, 50.0),
}


def _price() -> tuple[float, float]:
    if os.environ.get("PHOENIX_PRICE_IN") and os.environ.get("PHOENIX_PRICE_OUT"):
        return float(os.environ["PHOENIX_PRICE_IN"]), float(os.environ["PHOENIX_PRICE_OUT"])
    return PRICES.get(MODEL, (0.40, 1.60))


def _is_reasoning(model: str) -> bool:
    return model.startswith(("gpt-5", "gpt-6", "o1", "o3", "o4"))

_client: OpenAI | None = None


def client() -> OpenAI:
    global _client
    if _client is None:
        _client = OpenAI(timeout=90, max_retries=1)
    return _client


class Usage:
    def __init__(self) -> None:
        self.tokens = 0
        self.cost = 0.0
        self.calls = 0

    def add(self, resp) -> None:
        u = resp.usage
        pin, pout = _price()
        self.tokens += (u.prompt_tokens or 0) + (u.completion_tokens or 0)
        self.cost += (u.prompt_tokens or 0) / 1e6 * pin + (u.completion_tokens or 0) / 1e6 * pout
        self.calls += 1


def chat(system: str, user: str, usage: Usage, *, as_json: bool = False, max_tokens: int = 900,
         temperature: float = 0.6) -> str | dict:
    kw = {}
    if as_json:
        kw["response_format"] = {"type": "json_object"}
    last_err = None
    for attempt in range(2):
        if _is_reasoning(MODEL):
            # reasoning models: no temperature, max_completion_tokens (includes reasoning tokens)
            params = {"max_completion_tokens": (max_tokens * 2 + 1500) * (attempt + 1)}
            if REASONING_EFFORT:
                params["reasoning_effort"] = REASONING_EFFORT
        else:
            params = {"temperature": temperature, "max_tokens": max_tokens * (attempt + 1)}
        resp = client().chat.completions.create(
            model=MODEL, messages=[{"role": "system", "content": system}, {"role": "user", "content": user}],
            **params, **kw)
        usage.add(resp)
        text = resp.choices[0].message.content or ""
        if not as_json:
            return text.strip()
        try:
            return json.loads(text)
        except json.JSONDecodeError as e:
            last_err = e
            m = re.search(r"\{.*\}", text, re.S)
            if m:
                try:
                    return json.loads(m.group(0))
                except json.JSONDecodeError:
                    pass
    raise ValueError(f"LLM returned invalid JSON twice: {last_err}")
