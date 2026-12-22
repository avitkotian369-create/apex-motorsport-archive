import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.database import engine, Base
from app.api.routes import router as tasks_router
from app.api.automotive_routes import router as automotive_router
from app.scripts.add_car_slugs import migrate_car_slugs

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize SQLite/Postgres tables and run idempotent cars.slug migration on startup
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
    except Exception as exc:
        logger.warning("Startup table initialization skipped/failed: %s", exc)

    try:
        summary = await migrate_car_slugs(dispose_engine=False)
        logger.info(
            "Startup cars.slug migration complete (added_column=%s, updated=%d, already_synced=%d, unmatched=%d)",
            summary["added_column"],
            summary["updated"],
            summary["already_synced"],
            len(summary["unmatched"]),
        )
    except Exception as exc:
        logger.warning("Startup cars.slug migration skipped/failed: %s", exc)

    yield
    # Cleanup on shutdown
    await engine.dispose()


app = FastAPI(
    title=settings.PROJECT_NAME,
    version="1.0.0",
    description="Blueprint FastAPI service supporting SQLite and PostgreSQL with async SQLAlchemy",
    lifespan=lifespan,
)

# CORS configuration: explicit origins by default; optional regex only when configured
cors_kwargs = {
    "allow_origins": settings.CORS_ORIGINS,
    "allow_credentials": True,
    "allow_methods": ["*"],
    "allow_headers": ["*"],
}
if settings.CORS_ORIGIN_REGEX:
    cors_kwargs["allow_origin_regex"] = settings.CORS_ORIGIN_REGEX

app.add_middleware(CORSMiddleware, **cors_kwargs)


@app.get("/api/health", tags=["Health"])
async def health_check():
    return {
        "status": "healthy",
        "service": settings.PROJECT_NAME,
        "environment": settings.ENVIRONMENT,
        "database": "connected",
    }


# Include API routers
app.include_router(tasks_router)
app.include_router(automotive_router)
