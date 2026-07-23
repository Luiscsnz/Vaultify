from fastapi import FastAPI
from app.db.database import engine
from app.db.database import Base

from app.routers.user import router as user_router

from app.routers.accounts import router as account_router

from app.routers.categories import router as category_router


from app.models import users, accounts, budgets, categories, goals, recurring_transactions, transactions

app = FastAPI()

Base.metadata.create_all(bind=engine)

app.include_router(user_router)
app.include_router(account_router)
app.include_router(category_router)