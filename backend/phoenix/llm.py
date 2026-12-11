"""Tiny OpenAI wrapper that returns usage + cost, with chaos hooks."""
from __future__ import annotations

import json
import re
import time

from openai import OpenAI

from .env import MODEL

# $ per 1M tokens (input, output)
PRICES = {
    "gpt-4.1-mini": (0.40, 1.60), "gpt-4.1": (2.00, 8.00), "gpt-4o-mini": (0.15, 0.60),
    "gpt-4.1-nano": (0.10, 0.40),
}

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
        pin, pout = PRICES.get(MODEL, (0.40, 1.60))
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
        resp = client().chat.completions.create(
            model=MODEL, temperature=temperature, max_tokens=max_tokens * (attempt + 1),
            messages=[{"role": "system", "content": system}, {"role": "user", "content": user}], **kw)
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
