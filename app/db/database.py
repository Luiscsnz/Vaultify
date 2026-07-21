import os
import time

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from sqlalchemy.exc import OperationalError

DATABASE_URL = "postgresql://neondb_owner:npg_umBXYexft0v4@ep-holy-morning-avh4sx92-pooler.c-11.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"

# DATABASE_URL = os.getenv("DATABASE_URL")

engine = create_engine(DATABASE_URL)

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