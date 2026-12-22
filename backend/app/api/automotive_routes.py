import asyncio
import logging
import os
import time
from collections import defaultdict, deque
from typing import Deque, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Request
from google import genai
from google.genai import types
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.database import get_db
from app.models.automotive import Brand, Car, Subsystem, Part, Fastener
from app.schemas.automotive import (
    BrandResponse,
    CarResponse,
    CarDetailResponse,
    SubsystemResponse,
    FastenerResponse,
    PitWallAskRequest,
    PitWallAskResponse,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/automotive", tags=["Automotive"])

# Lightweight per-IP sliding-window rate limiter for AI Pit-Wall (10 req / 60s)
_RATE_LIMIT_MAX = 10
_RATE_LIMIT_WINDOW_SEC = 60.0
_rate_limit_hits: Dict[str, Deque[float]] = defaultdict(deque)
_PIT_WALL_MODEL = "gemini-2.5-flash"
_PIT_WALL_TIMEOUT_SEC = 20.0
_PLACEHOLDER_KEY = "your_gemini_api_key_here"
_cached_genai_client: Optional[genai.Client] = None
_cached_genai_key_present = False


def _get_api_key() -> Optional[str]:
    raw = os.getenv("GEMINI_API_KEY") or settings.GEMINI_API_KEY
    if not raw:
        return None
    cleaned = raw.strip()
    if not cleaned or cleaned == _PLACEHOLDER_KEY:
        return None
    return cleaned


def _get_genai_client() -> Optional[genai.Client]:
    global _cached_genai_client, _cached_genai_key_present
    api_key = _get_api_key()
    if not api_key:
        _cached_genai_client = None
        _cached_genai_key_present = False
        return None
    if _cached_genai_client is None or not _cached_genai_key_present:
        _cached_genai_client = genai.Client(api_key=api_key)
        _cached_genai_key_present = True
    return _cached_genai_client


def _enforce_rate_limit(request: Request) -> None:
    forwarded = request.headers.get("x-forwarded-for", "")
    client_ip = (
        forwarded.split(",")[0].strip()
        if forwarded
        else (request.client.host if request.client else "unknown")
    )
    now = time.monotonic()
    hits = _rate_limit_hits[client_ip]
    cutoff = now - _RATE_LIMIT_WINDOW_SEC
    while hits and hits[0] <= cutoff:
        hits.popleft()
    if len(hits) >= _RATE_LIMIT_MAX:
        retry_after = max(1, int(_RATE_LIMIT_WINDOW_SEC - (now - hits[0])))
        raise HTTPException(
            status_code=429,
            detail="Rate limit exceeded (max 10 Pit-Wall queries per minute). Please wait and try again.",
            headers={"Retry-After": str(retry_after)},
        )
    hits.append(now)


def _build_pit_wall_prompt(car: Car, payload: PitWallAskRequest) -> str:
    part_lines: List[str] = []
    for p in car.parts:
        fastener_summary = ""
        if p.fasteners:
            f0 = p.fasteners[0]
            fastener_summary = (
                f" | Fastener: {f0.thread_size} {f0.drive_type} {f0.grade}, "
                f"{f0.torque_spec_nm} Nm (qty {f0.quantity_used})"
            )
        part_lines.append(
            f"- [{p.part_number}] {p.name} ({p.category or 'Component'}) | "
            f"Material: {p.material or 'N/A'} | Weight: {p.weight_kg or 'N/A'} kg | "
            f"Joint: {p.joint_spec or 'N/A'}{fastener_summary} | "
            f"Function: {p.function or 'N/A'}"
        )

    parts_block = "\n".join(part_lines) if part_lines else "- No components indexed in DB."
    context_block = "None (vehicle-wide query)."
    if payload.part_context:
        ctx = payload.part_context
        context_block = (
            f"Callout: {ctx.callout_number or 'N/A'} | "
            f"Name: {ctx.name or 'N/A'} | "
            f"Part #: {ctx.part_number or 'N/A'} | "
            f"Material: {ctx.material or 'N/A'} | "
            f"Torque/Spec: {ctx.torque_spec or 'N/A'}"
        )

    return (
        f"You are MONOCOQUE Pit-Wall, a concise motorsport race engineer assisting a builder.\n"
        f"Answer the engineer's question clearly and concisely (max ~150 words, plain technical prose or tight bullets).\n"
        f"Rules:\n"
        f"1. Clearly distinguish verified database specs (labeled 'Verified DB Spec:') from general motorsport engineering principles.\n"
        f"2. NEVER fabricate OEM part numbers, bolt grades, or torque specs not present in the context below.\n"
        f"3. If a requested spec is absent from the database context, state explicitly that it is not listed in the database.\n\n"
        f"VEHICLE: {car.year} {car.model} — {car.trim or 'Standard'} (slug: {car.slug}, VIN prefix: {car.vin_prefix or 'N/A'})\n"
        f"SELECTED PART CONTEXT: {context_block}\n\n"
        f"VERIFIED DATABASE COMPONENTS ({len(car.parts)}):\n{parts_block}\n\n"
        f"ENGINEER QUESTION:\n{payload.question}"
    )


@router.get("/brands", response_model=List[BrandResponse])
async def list_brands(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Brand).options(selectinload(Brand.cars)))
    return result.scalars().all()


@router.get("/subsystems", response_model=List[SubsystemResponse])
async def list_subsystems(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Subsystem).order_by(Subsystem.id))
    return result.scalars().all()


@router.get("/cars", response_model=List[CarResponse])
async def list_cars(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Car).order_by(Car.id))
    return result.scalars().all()


@router.get("/cars/by-slug/{slug}", response_model=CarDetailResponse)
async def get_car_detail_by_slug(slug: str, db: AsyncSession = Depends(get_db)):
    query = (
        select(Car)
        .where(Car.slug == slug)
        .options(selectinload(Car.parts).selectinload(Part.fasteners))
    )
    result = await db.execute(query)
    car = result.scalar_one_or_none()
    if not car:
        raise HTTPException(status_code=404, detail="Car not found")
    return car


@router.post("/cars/by-slug/{slug}/ask", response_model=PitWallAskResponse)
async def ask_pit_wall(
    slug: str,
    payload: PitWallAskRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    _enforce_rate_limit(request)

    query = (
        select(Car)
        .where(Car.slug == slug)
        .options(selectinload(Car.parts).selectinload(Part.fasteners))
    )
    result = await db.execute(query)
    car = result.scalar_one_or_none()
    if not car:
        raise HTTPException(status_code=404, detail="Car not found")

    client = _get_genai_client()
    if client is None:
        raise HTTPException(
            status_code=503,
            detail="AI Pit-Wall is not configured on this server (missing GEMINI_API_KEY).",
        )

    prompt = _build_pit_wall_prompt(car, payload)

    def _call_gemini() -> str:
        response = client.models.generate_content(
            model=_PIT_WALL_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(temperature=0.2),
        )
        return (response.text or "").strip()

    try:
        answer = await asyncio.wait_for(
            asyncio.to_thread(_call_gemini),
            timeout=_PIT_WALL_TIMEOUT_SEC,
        )
    except asyncio.TimeoutError:
        logger.warning("Pit-Wall Gemini request timed out for slug=%s", slug)
        raise HTTPException(
            status_code=504,
            detail="AI Pit-Wall upstream model timed out. Please try again.",
        )
    except Exception as exc:
        logger.error("Pit-Wall Gemini request failed for slug=%s: %s", slug, type(exc).__name__)
        raise HTTPException(
            status_code=502,
            detail="AI Pit-Wall upstream service returned an error. Please try again.",
        )

    if not answer:
        raise HTTPException(
            status_code=502,
            detail="AI Pit-Wall returned an empty response. Please try again.",
        )

    return PitWallAskResponse(
        slug=car.slug or slug,
        vehicle=f"{car.year} {car.model}",
        answer=answer,
        model=_PIT_WALL_MODEL,
        context_part_number=payload.part_context.part_number if payload.part_context else None,
        grounded_part_count=len(car.parts),
    )


@router.get("/cars/{car_id}", response_model=CarDetailResponse)
async def get_car_detail(car_id: int, db: AsyncSession = Depends(get_db)):
    query = (
        select(Car)
        .where(Car.id == car_id)
        .options(selectinload(Car.parts).selectinload(Part.fasteners))
    )
    result = await db.execute(query)
    car = result.scalar_one_or_none()
    if not car:
        raise HTTPException(status_code=404, detail="Car not found")
    return car


@router.get("/cars/{car_id}/fasteners", response_model=List[FastenerResponse])
async def get_car_fasteners(car_id: int, db: AsyncSession = Depends(get_db)):
    query = (
        select(Fastener)
        .join(Part, Fastener.part_id == Part.id)
        .where(Part.car_id == car_id)
    )
    result = await db.execute(query)
    return result.scalars().all()
