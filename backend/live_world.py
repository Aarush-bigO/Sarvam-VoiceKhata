"""Live World Grounding Engine for VoiceKhata (Zero extra API keys).

Turns VoiceKhata into a universal voice OS by fetching real-time context from free,
keyless public APIs before passing facts to Sarvam Chat LLM (`sarvam-105b-conversations`):
- Weather (any city worldwide): Open-Meteo Geocoding + Forecast
- Live Crypto (BTC, ETH, SOL, etc.): CoinGecko INR/USD
- Breaking News (India & topic search): Google News RSS
- World Knowledge (any question): Wikipedia Search + Summary API
"""

from __future__ import annotations

import re
import time
import xml.etree.ElementTree as ET
from collections import OrderedDict
from typing import Any, Optional
from urllib.parse import quote

import httpx

_UA = {"User-Agent": "Mozilla/5.0 VoiceKhata/1.0"}
_WORLD_CACHE: OrderedDict[str, tuple[float, float, dict[str, Any]]] = OrderedDict()
_WORLD_CACHE_MAX = 128


def _world_cache_get(key: str) -> Optional[dict[str, Any]]:
    entry = _WORLD_CACHE.get(key)
    if not entry:
        return None
    ts, ttl, val = entry
    if time.monotonic() - ts >= ttl:
        _WORLD_CACHE.pop(key, None)
        return None
    _WORLD_CACHE.move_to_end(key)
    return val


def _world_cache_set(key: str, val: dict[str, Any], ttl: float = 180.0) -> dict[str, Any]:
    _WORLD_CACHE[key] = (time.monotonic(), ttl, val)
    _WORLD_CACHE.move_to_end(key)
    while len(_WORLD_CACHE) > _WORLD_CACHE_MAX:
        _WORLD_CACHE.popitem(last=False)
    return val

_CITY_STOPWORDS = {
    "aaj", "abhi", "kal", "ka", "ki", "ke", "mein", "me", "in", "at", "of", "the",
    "weather", "mausam", "temperature", "temp", "barish", "rain", "kaisa", "kaisi",
    "hai", "hoga", "today", "now", "right", "what", "is", "whats", "batao", "tell",
    "how", "forecast", "climate", "chal", "raha", "please", "bhai",
}

_CRYPTO_MAP = {
    "bitcoin": "bitcoin",
    "btc": "bitcoin",
    "ethereum": "ethereum",
    "eth": "ethereum",
    "solana": "solana",
    "sol": "solana",
    "dogecoin": "dogecoin",
    "doge": "dogecoin",
    "usdt": "tether",
    "xrp": "ripple",
}


def _extract_city(text: str) -> Optional[str]:
    m = re.search(r"\b(?:in|at|of)\s+([a-zA-Z][a-zA-Z\s]{1,28})", text, re.I)
    if m:
        cand = re.split(r"\b(?:today|now|weather|mausam|temp|kaisa|hai|tomorrow|and|aur)\b|,", m.group(1), flags=re.I)[0].strip()
        if cand and cand.lower() not in _CITY_STOPWORDS:
            return cand
    tokens = [t.strip("?,!. ") for t in text.split()]
    candidates = [t for t in tokens if t.isalpha() and len(t) >= 3 and t.lower() not in _CITY_STOPWORDS]
    return candidates[0] if candidates else None


async def fetch_live_weather(city: str) -> Optional[dict[str, Any]]:
    cache_key = f"wx:{city.strip().lower()}"
    hit = _world_cache_get(cache_key)
    if hit is not None:
        return hit
    try:
        async with httpx.AsyncClient(timeout=6.0, headers=_UA) as client:
            geo = await client.get(
                f"https://geocoding-api.open-meteo.com/v1/search?name={quote(city)}&count=1"
            )
            if geo.status_code != 200:
                return None
            results = geo.json().get("results") or []
            if not results:
                return None
            loc = results[0]
            lat, lon = loc["latitude"], loc["longitude"]
            fc = await client.get(
                f"https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}"
                "&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code"
            )
            if fc.status_code != 200:
                return None
            cur = fc.json().get("current") or {}
            temp = cur.get("temperature_2m")
            hum = cur.get("relative_humidity_2m")
            wind = cur.get("wind_speed_10m")
            place = ", ".join(p for p in (loc.get("name"), loc.get("admin1"), loc.get("country")) if p)
            return _world_cache_set(cache_key, {
                "source": "open-meteo",
                "city": loc.get("name", city),
                "context": f"Live weather in {place}: {temp}°C, humidity {hum}%, wind {wind} km/h.",
                "fallback_reply": f"Abhi {loc.get('name', city)} mein {temp}°C temperature hai, humidity {hum}% aur wind speed {wind} km/h.",
                "raw": {"place": place, "temp_c": temp, "humidity_pct": hum, "wind_kmh": wind},
            }, ttl=180.0)
    except Exception:
        return None


async def fetch_live_crypto(text: str) -> Optional[dict[str, Any]]:
    q = text.lower()
    ids = sorted({cid for kw, cid in _CRYPTO_MAP.items() if re.search(rf"\b{kw}\b", q)})
    if not ids:
        ids = ["bitcoin", "ethereum"]
    cache_key = f"crypto:{','.join(ids)}"
    hit = _world_cache_get(cache_key)
    if hit is not None:
        return hit
    try:
        async with httpx.AsyncClient(timeout=6.0, headers=_UA) as client:
            r = await client.get(
                f"https://api.coingecko.com/api/v3/simple/price?ids={','.join(ids)}&vs_currencies=inr,usd"
            )
            if r.status_code != 200:
                return None
            data = r.json()
            parts = []
            for cid in ids:
                row = data.get(cid)
                if not row:
                    continue
                inr = row.get("inr")
                usd = row.get("usd")
                parts.append(f"{cid.title()}: ₹{inr:,.0f} (${usd:,.0f})")
            if not parts:
                return None
            summary = " | ".join(parts)
            return _world_cache_set(cache_key, {
                "source": "coingecko",
                "context": f"Live crypto prices right now: {summary}.",
                "fallback_reply": f"Abhi live crypto rate: {summary}.",
                "raw": data,
            }, ttl=120.0)
    except Exception:
        return None


async def fetch_live_news(topic: Optional[str] = None) -> Optional[dict[str, Any]]:
    cache_key = f"news:{(topic or '').strip().lower()}"
    hit = _world_cache_get(cache_key)
    if hit is not None:
        return hit
    try:
        url = (
            f"https://news.google.com/rss/search?q={quote(topic)}&hl=en-IN&gl=IN&ceid=IN:en"
            if topic
            else "https://news.google.com/rss?hl=en-IN&gl=IN&ceid=IN:en"
        )
        async with httpx.AsyncClient(timeout=6.0, headers=_UA, follow_redirects=True) as client:
            r = await client.get(url)
            if r.status_code != 200:
                return None
            root = ET.fromstring(r.content)
            titles = [t.strip() for t in (it.findtext("title") or "" for it in root.findall(".//item")[:4]) if t.strip()]
            if not titles:
                return None
            joined = " ; ".join(titles[:4])
            return _world_cache_set(cache_key, {
                "source": "google-news-in-rss",
                "context": f"Top live India news headlines right now: {joined}.",
                "fallback_reply": f"Aaj ki top headlines: {'; '.join(titles[:3])}.",
                "raw": {"headlines": titles},
            }, ttl=180.0)
    except Exception:
        return None


async def fetch_wiki_search_snippet(query: str) -> Optional[dict[str, Any]]:
    clean_q = re.sub(r"[?!.,]", " ", query).strip()
    if len(clean_q) < 3:
        return None
    cache_key = f"wiki:{clean_q.lower()}"
    hit = _world_cache_get(cache_key)
    if hit is not None:
        return hit
    try:
        async with httpx.AsyncClient(timeout=6.0, headers=_UA) as client:
            s = await client.get(
                f"https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch={quote(clean_q)}&format=json&srlimit=1"
            )
            if s.status_code != 200:
                return None
            hits = s.json().get("query", {}).get("search") or []
            if not hits:
                return None
            title = hits[0]["title"]
            summ = await client.get(
                f"https://en.wikipedia.org/api/rest_v1/page/summary/{quote(title.replace(' ', '_'))}"
            )
            if summ.status_code != 200:
                return None
            extract = (summ.json().get("extract") or "").strip()
            if not extract:
                return None
            short = extract[:550]
            return _world_cache_set(cache_key, {
                "source": "wikipedia-live",
                "title": title,
                "context": f"Wikipedia ({title}): {short}",
                "fallback_reply": short[:320],
                "raw": {"title": title},
            }, ttl=600.0)
    except Exception:
        return None


async def resolve_live_world_context(text: str) -> Optional[dict[str, Any]]:
    """Detect weather, crypto, news, or factual world queries and fetch real-time web context."""
    q = (text or "").strip().lower()
    if not q:
        return None

    if any(w in q for w in ("weather", "mausam", "temperature", "barish", "rain forecast", "climate")):
        city = _extract_city(text) or "Delhi"
        return await fetch_live_weather(city)

    if any(re.search(rf"\b{kw}\b", q) for kw in _CRYPTO_MAP) or "crypto" in q:
        return await fetch_live_crypto(text)

    if any(w in q for w in ("latest news", "top news", "headlines", "aaj ki news", "khabar", "breaking news", "news")):
        m = re.search(r"\b(?:about|on|for)\s+([a-zA-Z0-9\s]{2,30})", text, re.I)
        topic = m.group(1).strip() if m else None
        return await fetch_live_news(topic)

    return None
