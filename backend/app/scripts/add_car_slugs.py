"""
Idempotent, non-destructive migration script to add `cars.slug` and populate
the 6 MONOCOQUE frontend slugs on both SQLite and PostgreSQL databases.

Usage (from backend/):
    python -m app.scripts.add_car_slugs
"""

import asyncio
import sys
from pathlib import Path
from typing import Optional

from sqlalchemy import select, text

# Ensure backend root is on Python path when run directly
BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.database import AsyncSessionLocal, engine
from app.models.automotive import Car

VIN_PREFIX_TO_SLUG = {
    "WP0AF2A9": "porsche-911-gt3-rs",
    "WBS43AZ0": "bmw-m4-csl",
    "SA9AB54B": "mclaren-f1-xp5",
    "ZFFGJ34B": "ferrari-f40",
    "BNR34-00": "nissan-skyline-gtr-r34",
    "WVWZZZCD": "volkswagen-golf-r-mk8",
}

MODEL_SUBSTRING_TO_SLUG = (
    ("911 gt3 rs", "porsche-911-gt3-rs"),
    ("gt3 rs", "porsche-911-gt3-rs"),
    ("m4 csl", "bmw-m4-csl"),
    ("f1 (xp5)", "mclaren-f1-xp5"),
    ("xp5", "mclaren-f1-xp5"),
    ("f40", "ferrari-f40"),
    ("skyline", "nissan-skyline-gtr-r34"),
    ("r34", "nissan-skyline-gtr-r34"),
    ("golf r", "volkswagen-golf-r-mk8"),
)


def resolve_slug(car: Car) -> Optional[str]:
    if car.vin_prefix:
        vin_match = VIN_PREFIX_TO_SLUG.get(car.vin_prefix.strip().upper())
        if vin_match:
            return vin_match

    model_norm = (car.model or "").strip().lower()
    for needle, slug in MODEL_SUBSTRING_TO_SLUG:
        if needle in model_norm:
            return slug

    return None


async def ensure_slug_column_and_index() -> bool:
    """Add `cars.slug` column and unique index if they do not exist yet."""
    dialect = engine.dialect.name
    added_column = False

    async with engine.begin() as conn:
        if dialect == "sqlite":
            result = await conn.execute(text("PRAGMA table_info(cars)"))
            existing_cols = {row[1] for row in result.fetchall()}
            if "slug" not in existing_cols:
                await conn.execute(text("ALTER TABLE cars ADD COLUMN slug VARCHAR(120)"))
                added_column = True
            await conn.execute(
                text("CREATE UNIQUE INDEX IF NOT EXISTS ix_cars_slug ON cars (slug)")
            )
        else:
            result = await conn.execute(
                text(
                    "SELECT column_name FROM information_schema.columns "
                    "WHERE table_name = 'cars' AND column_name = 'slug'"
                )
            )
            if result.first() is None:
                await conn.execute(text("ALTER TABLE cars ADD COLUMN slug VARCHAR(120)"))
                added_column = True
            await conn.execute(
                text("CREATE UNIQUE INDEX IF NOT EXISTS ix_cars_slug ON cars (slug)")
            )

    return added_column


async def migrate_car_slugs(dispose_engine: bool = False) -> dict:
    """
    Idempotently add `cars.slug` (plus unique index) and backfill known slugs.
    Set `dispose_engine=True` only for standalone CLI runs so server pools stay open.
    """
    print(f"Running idempotent cars.slug migration (dialect: {engine.dialect.name})...")
    added = await ensure_slug_column_and_index()
    print(f"Column `cars.slug`: {'ADDED' if added else 'already present'}")

    updated = 0
    already_synced = 0
    unmatched = []

    try:
        async with AsyncSessionLocal() as session:
            result = await session.execute(select(Car).order_by(Car.id))
            cars = result.scalars().all()

            for car in cars:
                target_slug = resolve_slug(car)
                if not target_slug:
                    unmatched.append(
                        {"id": car.id, "model": car.model, "vin_prefix": car.vin_prefix}
                    )
                    continue

                if car.slug == target_slug:
                    already_synced += 1
                else:
                    car.slug = target_slug
                    updated += 1

            if updated:
                await session.commit()
    finally:
        if dispose_engine:
            await engine.dispose()

    print(f"Updated rows: {updated}")
    print(f"Already synced rows: {already_synced}")
    if unmatched:
        print(f"Unmatched rows ({len(unmatched)}):")
        for row in unmatched:
            print(f"  - id={row['id']} model={row['model']!r} vin_prefix={row['vin_prefix']!r}")
    else:
        print("Unmatched rows: 0")

    return {
        "added_column": added,
        "updated": updated,
        "already_synced": already_synced,
        "unmatched": unmatched,
    }


if __name__ == "__main__":
    asyncio.run(migrate_car_slugs(dispose_engine=True))
