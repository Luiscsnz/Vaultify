import os

from dotenv import load_dotenv

load_dotenv()

# Fallback a la instancia de Neon usada durante el desarrollo inicial.
DEFAULT_DATABASE_URL = (
    "postgresql://neondb_owner:npg_umBXYexft0v4"
    "@ep-holy-morning-avh4sx92-pooler.c-11.us-east-1.aws.neon.tech"
    "/neondb?sslmode=require&channel_binding=require"
)


def _normalize(url: str) -> str:
    """`postgres://` es un alias heredado que SQLAlchemy 2 ya no resuelve."""
    if url.startswith("postgres://"):
        return url.replace("postgres://", "postgresql://", 1)
    return url


def _resolve_database_url() -> str:
    """Elige la base contra la que corre la app.

    VAULTIFY_DATABASE_URL manda sobre DATABASE_URL a propósito: DATABASE_URL
    suele estar exportada a nivel de shell por otros proyectos, y apuntar la
    API a esa base sería silencioso y destructivo. Dentro de Docker sólo
    existe DATABASE_URL (la inyecta docker-compose) y se usa esa.
    """
    url = os.getenv("VAULTIFY_DATABASE_URL") or os.getenv("DATABASE_URL")
    return _normalize(url) if url else DEFAULT_DATABASE_URL


DATABASE_URL = _resolve_database_url()

PROJECT_NAME = "Vaultify API"
PROJECT_DESCRIPTION = "API de finanzas personales: cuentas, movimientos, presupuestos y metas."
PROJECT_VERSION = "1.0.0"

# Orígenes permitidos para el frontend (Vite levanta en 5173).
CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173",
    ).split(",")
    if origin.strip()
]

DEFAULT_CURRENCY = os.getenv("DEFAULT_CURRENCY", "COP")
DEFAULT_TIMEZONE = os.getenv("DEFAULT_TIMEZONE", "America/Bogota")
