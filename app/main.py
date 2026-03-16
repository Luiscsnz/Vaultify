from fastapi import FastAPI
from app.db.database import engine
from app.db.database import Base
from app.models import users
from app.routers.user import router

app = FastAPI()

Base.metadata.create_all(bind=engine)


app.include_router(router)