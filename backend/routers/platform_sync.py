"""Platform Payout Sync & Settlement Reconciliation for VoiceKhata.

Connects real merchant exports and webhook events from major Indian platforms:
Swiggy, Zomato, Blinkit, Zepto, Amazon Seller, Flipkart, Razorpay, and PhonePe Business.

Honesty note: Major platforms do not expose open public payout APIs without an individual
merchant's private OAuth/webhook secret. This router therefore provides:
1. Real CSV settlement report upload & column auto-detection (RFC 4180 CSV).
2. Real idempotent JSON webhook receivers (`POST /api/integrations/webhook/{platform}`).
3. Explicit sample settlement generator (`is_sample=True`) for zero-setup demos.
4. Direct atomic posting of gross sales + platform fee expenses into VoiceKhata's SQLite ledger.
"""

from __future__ import annotations

import csv
import io
import re
from collections import OrderedDict
from typing import Any, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from database import LedgerEntry, get_db

router = APIRouter(prefix="/api/integrations", tags=["Platform Payout Sync"])

PLATFORMS: dict[str, dict[str, Any]] = {
    "swiggy": {
        "id": "swiggy",
        "name": "Swiggy",
        "sector": "Cafe / Food",
        "expected_commission_pct": 22.0,
        "hsn_code": "9963",
        "gst_rate": 5.0,
    },
    "zomato": {
        "id": "zomato",
        "name": "Zomato",
        "sector": "Cafe / Food",
        "expected_commission_pct": 23.0,
        "hsn_code": "9963",
        "gst_rate": 5.0,
    },
    "blinkit": {
        "id": "blinkit",
        "name": "Blinkit",
        "sector": "Retail / Quick-Comm",
        "expected_commission_pct": 16.0,
        "hsn_code": "2106",
        "gst_rate": 5.0,
    },
    "zepto": {
        "id": "zepto",
        "name": "Zepto",
        "sector": "Retail / Quick-Comm",
        "expected_commission_pct": 15.0,
        "hsn_code": "2106",
        "gst_rate": 5.0,
    },
    "amazon": {
        "id": "amazon",
        "name": "Amazon Seller",
        "sector": "B2B / E-Comm",
        "expected_commission_pct": 12.0,
        "hsn_code": "9985",
        "gst_rate": 18.0,
    },
    "flipkart": {
        "id": "flipkart",
        "name": "Flipkart",
        "sector": "B2B / E-Comm",
        "expected_commission_pct": 14.0,
        "hsn_code": "9985",
        "gst_rate": 18.0,
    },
    "razorpay": {
        "id": "razorpay",
        "name": "Razorpay",
        "sector": "Payments (All)",
        "expected_commission_pct": 2.0,
        "hsn_code": "9971",
        "gst_rate": 18.0,
    },
    "phonepe": {
        "id": "phonepe",
        "name": "PhonePe Business",
        "sector": "Payments (All)",
        "expected_commission_pct": 0.5,
        "hsn_code": "9971",
        "gst_rate": 18.0,
    },
}

_SEEN_WEBHOOK_EVENTS: OrderedDict[str, None] = OrderedDict()
_SEEN_WEBHOOK_MAX = 2000

# Clearly labelled sample settlement rows for zero-setup demo testing (includes 1 intentional fee anomaly per platform)
_SAMPLE_ORDERS: dict[str, list[dict[str, Any]]] = {
    "swiggy": [
        {"order_id": "SWG-90412", "gross": 1240, "commission": 272.8, "gst": 49.1, "tcs": 12.4, "refund": 0},
        {"order_id": "SWG-90419", "gross": 860, "commission": 189.2, "gst": 34.0, "tcs": 8.6, "refund": 0},
        {"order_id": "SWG-90425", "gross": 2150, "commission": 623.5, "gst": 112.2, "tcs": 21.5, "refund": 0},  # 29% anomaly
        {"order_id": "SWG-90431", "gross": 690, "commission": 151.8, "gst": 27.3, "tcs": 6.9, "refund": 0},
    ],
    "zomato": [
        {"order_id": "ZMT-55201", "gross": 1580, "commission": 363.4, "gst": 65.4, "tcs": 15.8, "refund": 0},
        {"order_id": "ZMT-55218", "gross": 920, "commission": 285.2, "gst": 51.3, "tcs": 9.2, "refund": 0},  # 31% anomaly
        {"order_id": "ZMT-55224", "gross": 2400, "commission": 552.0, "gst": 99.4, "tcs": 24.0, "refund": 0},
    ],
    "blinkit": [
        {"order_id": "BLK-30112", "gross": 3400, "commission": 544.0, "gst": 97.9, "tcs": 34.0, "refund": 0},
        {"order_id": "BLK-30118", "gross": 1950, "commission": 409.5, "gst": 73.7, "tcs": 19.5, "refund": 0},  # 21% anomaly
        {"order_id": "BLK-30129", "gross": 2850, "commission": 456.0, "gst": 82.1, "tcs": 28.5, "refund": 0},
    ],
    "zepto": [
        {"order_id": "ZPT-7721", "gross": 2600, "commission": 390.0, "gst": 70.2, "tcs": 26.0, "refund": 0},
        {"order_id": "ZPT-7745", "gross": 1800, "commission": 360.0, "gst": 64.8, "tcs": 18.0, "refund": 0},  # 20% anomaly
    ],
    "amazon": [
        {"order_id": "AMZ-408-112", "gross": 8500, "commission": 1020.0, "gst": 183.6, "tcs": 85.0, "refund": 0},
        {"order_id": "AMZ-408-119", "gross": 4200, "commission": 714.0, "gst": 128.5, "tcs": 42.0, "refund": 0},  # 17% anomaly
    ],
    "flipkart": [
        {"order_id": "FLK-OD9912", "gross": 6400, "commission": 896.0, "gst": 161.3, "tcs": 64.0, "refund": 0},
        {"order_id": "FLK-OD9928", "gross": 3800, "commission": 722.0, "gst": 130.0, "tcs": 38.0, "refund": 0},  # 19% anomaly
    ],
    "razorpay": [
        {"order_id": "pay_RZP001", "gross": 12500, "commission": 250.0, "gst": 45.0, "tcs": 0, "refund": 0},
        {"order_id": "pay_RZP002", "gross": 6000, "commission": 270.0, "gst": 48.6, "tcs": 0, "refund": 0},  # 4.5% anomaly
    ],
    "phonepe": [
        {"order_id": "PP-TXN8801", "gross": 9800, "commission": 49.0, "gst": 8.8, "tcs": 0, "refund": 0},
        {"order_id": "PP-TXN8812", "gross": 4500, "commission": 135.0, "gst": 24.3, "tcs": 0, "refund": 0},  # 3% anomaly
    ],
}


def _to_float(raw: Any) -> float:
    if raw is None:
        return 0.0
    s = re.sub(r"[^0-9.\-]", "", str(raw))
    if not s or s in ("-", "."):
        return 0.0
    try:
        return round(float(s), 2)
    except ValueError:
        return 0.0


def _pick_col(row: dict[str, Any], aliases: tuple[str, ...]) -> Any:
    norm = {re.sub(r"[^a-z0-9]", "", k.lower()): v for k, v in row.items() if k}
    for alias in aliases:
        key = re.sub(r"[^a-z0-9]", "", alias.lower())
        if key in norm:
            return norm[key]
    for alias in aliases:
        key = re.sub(r"[^a-z0-9]", "", alias.lower())
        for k, v in norm.items():
            if key in k:
                return v
    return None


def _reconcile_rows(platform_id: str, rows: list[dict[str, Any]], *, is_sample: bool = False) -> dict[str, Any]:
    meta = PLATFORMS[platform_id]
    expected_pct = float(meta["expected_commission_pct"])
    parsed_rows: list[dict[str, Any]] = []
    anomalies: list[dict[str, Any]] = []

    total_gross = 0.0
    total_commission = 0.0
    total_gst = 0.0
    total_tcs = 0.0
    total_refund = 0.0
    total_net = 0.0

    for idx, r in enumerate(rows):
        oid = str(_pick_col(r, ("order_id", "orderid", "txn_id", "payment_id", "id")) or f"{platform_id.upper()}-{idx+1}")
        gross = _to_float(_pick_col(r, ("gross", "order_value", "amount", "sale_amount", "subtotal")))
        if gross <= 0:
            continue
        commission = _to_float(_pick_col(r, ("commission", "platform_fee", "fee", "service_fee")))
        gst = _to_float(_pick_col(r, ("gst", "tax", "gst_on_fee")))
        tcs = _to_float(_pick_col(r, ("tcs", "tds", "withholding")))
        refund = _to_float(_pick_col(r, ("refund", "chargeback", "return_amount")))
        net_raw = _pick_col(r, ("net_payout", "net", "settlement", "payout"))
        computed_net = round(gross - commission - gst - tcs - refund, 2)
        net = _to_float(net_raw) if net_raw not in (None, "") else computed_net

        fee_pct = round((commission / gross) * 100.0, 2) if gross > 0 else 0.0
        total_gross += gross
        total_commission += commission
        total_gst += gst
        total_tcs += tcs
        total_refund += refund
        total_net += net

        item = {
            "order_id": oid,
            "gross": gross,
            "commission": commission,
            "gst": gst,
            "tcs": tcs,
            "refund": refund,
            "net_payout": net,
            "commission_pct": fee_pct,
        }
        parsed_rows.append(item)

        if fee_pct > expected_pct + 2.0:
            extra_inr = round(((fee_pct - expected_pct) / 100.0) * gross, 2)
            anomalies.append(
                {
                    "order_id": oid,
                    "expected_pct": expected_pct,
                    "charged_pct": fee_pct,
                    "overcharge_inr": extra_inr,
                    "reason": f"Commission {fee_pct}% exceeded contracted {expected_pct}% by ₹{int(extra_inr + 0.5):,}",
                }
            )

    total_deductions = round(total_commission + total_gst + total_tcs + total_refund, 2)
    effective_pct = round((total_commission / total_gross) * 100.0, 2) if total_gross > 0 else 0.0
    overcharge_sum = round(sum(a["overcharge_inr"] for a in anomalies), 2)

    spoken = (
        f"{meta['name']} se {round(total_gross):,} rupaye gross sale hui, "
        f"fees aur tax {round(total_deductions):,} rupaye kate, "
        f"aur net bank payout {round(total_net):,} rupaye bana."
    )
    if anomalies:
        spoken += (
            f" Dhyan dein: {len(anomalies)} order mein extra commission detect hua, "
            f"lagbhag {round(overcharge_sum):,} rupaye."
        )

    return {
        "platform": meta,
        "is_sample": is_sample,
        "order_count": len(parsed_rows),
        "gross_sales": round(total_gross, 2),
        "commission_total": round(total_commission, 2),
        "gst_total": round(total_gst, 2),
        "tcs_total": round(total_tcs, 2),
        "refund_total": round(total_refund, 2),
        "deductions_total": total_deductions,
        "net_payout": round(total_net, 2),
        "effective_commission_pct": effective_pct,
        "expected_commission_pct": expected_pct,
        "anomaly_count": len(anomalies),
        "estimated_overcharge_inr": overcharge_sum,
        "anomalies": anomalies,
        "rows": parsed_rows[:50],
        "spoken_summary": spoken,
    }


def _csv_to_rows(raw_csv: str) -> list[dict[str, Any]]:
    cleaned = raw_csv.lstrip("\ufeff").strip()
    if not cleaned:
        raise HTTPException(status_code=400, detail="Empty CSV content.")
    reader = csv.DictReader(io.StringIO(cleaned))
    if not reader.fieldnames:
        raise HTTPException(status_code=400, detail="CSV is missing a header row.")
    rows = [dict(row) for row in reader]
    if not rows:
        raise HTTPException(status_code=400, detail="CSV contains no data rows.")
    return rows


class SampleReq(BaseModel):
    platform_id: str = Field(..., min_length=2, max_length=32)


class CsvTextReq(BaseModel):
    platform_id: str = Field(..., min_length=2, max_length=32)
    csv_text: str = Field(..., min_length=1, max_length=200000)


class PostLedgerReq(BaseModel):
    platform_id: str = Field(..., min_length=2, max_length=32)
    gross_sales: float = Field(..., gt=0)
    deductions_total: float = Field(default=0.0, ge=0)
    order_count: int = Field(default=1, ge=1)
    is_sample: bool = False


class WebhookEventReq(BaseModel):
    event_id: str = Field(..., min_length=1, max_length=120)
    event_type: str = Field(default="settlement.processed", max_length=64)
    gross_amount: float = Field(..., gt=0)
    fee_amount: float = Field(default=0.0, ge=0)
    order_count: int = Field(default=1, ge=1)
    note: str = Field(default="", max_length=200)


@router.get("/platforms")
def list_platforms(db: Session = Depends(get_db)):
    entries = (
        db.query(LedgerEntry)
        .filter(LedgerEntry.raw_voice_text.like("platform:%"))
        .all()
    )
    totals: dict[str, dict[str, Any]] = {}
    for e in entries:
        parts = (e.raw_voice_text or "").split(":")
        pid = parts[1] if len(parts) > 1 else ""
        if pid not in totals:
            totals[pid] = {"synced_gross": 0.0, "synced_fees": 0.0, "batches": 0}
        if e.entry_type == "sale":
            totals[pid]["synced_gross"] = round(totals[pid]["synced_gross"] + float(e.total_amount), 2)
            totals[pid]["batches"] += 1
        elif e.entry_type == "expense":
            totals[pid]["synced_fees"] = round(totals[pid]["synced_fees"] + float(e.total_amount), 2)

    out = []
    for pid, meta in PLATFORMS.items():
        st = totals.get(pid, {"synced_gross": 0.0, "synced_fees": 0.0, "batches": 0})
        out.append(
            {
                **meta,
                "webhook_path": f"/api/integrations/webhook/{pid}",
                "mode": "CSV Upload / Webhook Ready",
                **st,
            }
        )
    return {"platforms": out, "count": len(out)}


@router.post("/sample-settlement")
def run_sample_settlement(req: SampleReq):
    pid = req.platform_id.strip().lower()
    if pid not in PLATFORMS:
        raise HTTPException(status_code=404, detail=f"Unsupported platform '{pid}'.")
    return _reconcile_rows(pid, _SAMPLE_ORDERS[pid], is_sample=True)


@router.post("/reconcile-csv-text")
def reconcile_csv_text(req: CsvTextReq):
    pid = req.platform_id.strip().lower()
    if pid not in PLATFORMS:
        raise HTTPException(status_code=404, detail=f"Unsupported platform '{pid}'.")
    rows = _csv_to_rows(req.csv_text)
    result = _reconcile_rows(pid, rows, is_sample=False)
    if result["order_count"] == 0:
        raise HTTPException(status_code=422, detail="No valid positive amount rows detected. Include columns like order_id, gross, commission, gst.")
    return result


@router.post("/reconcile-csv")
async def reconcile_csv_upload(
    platform_id: str = Form(...),
    file: UploadFile = File(...),
):
    pid = platform_id.strip().lower()
    if pid not in PLATFORMS:
        raise HTTPException(status_code=404, detail=f"Unsupported platform '{pid}'.")
    raw = await file.read()
    if len(raw) > 2_000_000:
        raise HTTPException(status_code=413, detail="CSV file exceeds 2 MB limit.")
    rows = _csv_to_rows(raw.decode("utf-8", errors="replace"))
    result = _reconcile_rows(pid, rows, is_sample=False)
    if result["order_count"] == 0:
        raise HTTPException(status_code=422, detail="No valid positive amount rows detected.")
    return result


@router.post("/post-to-ledger")
def post_settlement_to_ledger(req: PostLedgerReq, db: Session = Depends(get_db)):
    pid = req.platform_id.strip().lower()
    if pid not in PLATFORMS:
        raise HTTPException(status_code=404, detail=f"Unsupported platform '{pid}'.")
    meta = PLATFORMS[pid]
    net = round(max(0.0, req.gross_sales - req.deductions_total), 2)
    tag = "sample" if req.is_sample else "csv"

    sale_entry = LedgerEntry(
        customer_name=f"{meta['name']} Payout",
        item_description=f"{req.order_count} settled orders (net ₹{net:,.0f})",
        total_amount=round(req.gross_sales, 2),
        paid_amount=round(req.gross_sales, 2),
        due_amount=0.0,
        entry_type="sale",
        payment_mode="upi",
        hsn_code=meta["hsn_code"],
        gst_rate=meta["gst_rate"],
        raw_voice_text=f"platform:{pid}:{tag}:sale",
        language_detected="en-IN",
        is_settled=True,
    )
    db.add(sale_entry)

    fee_entry: Optional[LedgerEntry] = None
    if req.deductions_total > 0:
        fee_entry = LedgerEntry(
            customer_name=f"{meta['name']} Fees & Tax",
            item_description=f"Commission, GST & TCS on {req.order_count} orders",
            total_amount=round(req.deductions_total, 2),
            paid_amount=round(req.deductions_total, 2),
            due_amount=0.0,
            entry_type="expense",
            payment_mode="upi",
            hsn_code="9985",
            gst_rate=18.0,
            raw_voice_text=f"platform:{pid}:{tag}:fee",
            language_detected="en-IN",
            is_settled=True,
        )
        db.add(fee_entry)

    db.commit()
    db.refresh(sale_entry)
    if fee_entry:
        db.refresh(fee_entry)

    return {
        "posted": True,
        "platform": meta["name"],
        "sale_entry_id": sale_entry.id,
        "fee_entry_id": fee_entry.id if fee_entry else None,
        "gross_sales": round(req.gross_sales, 2),
        "deductions_total": round(req.deductions_total, 2),
        "net_payout": net,
    }


@router.post("/webhook/{platform_id}")
def receive_platform_webhook(
    platform_id: str,
    payload: WebhookEventReq,
    db: Session = Depends(get_db),
):
    pid = platform_id.strip().lower()
    if pid not in PLATFORMS:
        raise HTTPException(status_code=404, detail=f"Unsupported platform '{pid}'.")
    dedup_key = f"{pid}:{payload.event_id}"
    if dedup_key in _SEEN_WEBHOOK_EVENTS:
        _SEEN_WEBHOOK_EVENTS.move_to_end(dedup_key)
        return {"status": "duplicate_ignored", "event_id": payload.event_id, "platform": pid}

    _SEEN_WEBHOOK_EVENTS[dedup_key] = None
    while len(_SEEN_WEBHOOK_EVENTS) > _SEEN_WEBHOOK_MAX:
        _SEEN_WEBHOOK_EVENTS.popitem(last=False)
    meta = PLATFORMS[pid]
    net = round(max(0.0, payload.gross_amount - payload.fee_amount), 2)

    sale = LedgerEntry(
        customer_name=f"{meta['name']} Webhook",
        item_description=payload.note or f"{payload.event_type} ({payload.order_count} orders, net ₹{net:,.0f})",
        total_amount=round(payload.gross_amount, 2),
        paid_amount=round(payload.gross_amount, 2),
        due_amount=0.0,
        entry_type="sale",
        payment_mode="upi",
        hsn_code=meta["hsn_code"],
        gst_rate=meta["gst_rate"],
        raw_voice_text=f"platform:{pid}:webhook:{payload.event_id}",
        language_detected="en-IN",
        is_settled=True,
    )
    db.add(sale)
    if payload.fee_amount > 0:
        db.add(
            LedgerEntry(
                customer_name=f"{meta['name']} Fees",
                item_description=f"Webhook fee deduction ({payload.event_id})",
                total_amount=round(payload.fee_amount, 2),
                paid_amount=round(payload.fee_amount, 2),
                due_amount=0.0,
                entry_type="expense",
                payment_mode="upi",
                hsn_code="9985",
                gst_rate=18.0,
                raw_voice_text=f"platform:{pid}:webhook_fee:{payload.event_id}",
                language_detected="en-IN",
                is_settled=True,
            )
        )
    db.commit()
    db.refresh(sale)
    return {
        "status": "accepted",
        "event_id": payload.event_id,
        "platform": meta["name"],
        "sale_entry_id": sale.id,
        "net_payout": net,
    }
