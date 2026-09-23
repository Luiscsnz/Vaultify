import time

from sqlalchemy import create_engine
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import declarative_base, sessionmaker

from app.core.config import DATABASE_URL

engine = create_engine(
    DATABASE_URL,
    # Neon cierra conexiones ociosas: revalidar antes de usarlas evita
    # el "server closed the connection unexpectedly" tras un rato inactivo.
    pool_pre_ping=True,
    pool_recycle=300,
)

# esperar a que postgres esté listo
for i in range(10):
    try:
        conn = engine.connect()
        conn.close()
        break
    except OperationalError:
        print("DB not ready, waiting...")
        time.sleep(2)

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine
)

Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
