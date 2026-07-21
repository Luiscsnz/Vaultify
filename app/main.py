from fastapi import FastAPI
from app.db.database import engine
from app.db.database import Base
from app.routers.user import router

from app.models import accounts, budgets, categories, goals, recurring_transactions, transactions

app = FastAPI()

Base.metadata.create_all(bind=engine)


app.include_router(router)