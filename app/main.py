from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core import config
from app.db.database import Base, engine
from app.models import (  # noqa: F401 -- registran las tablas en Base.metadata
    accounts,
    budgets,
    categories,
    goals,
    recurring_transactions,
    transactions,
    users,
)
from app.routers import analytics, budgets as budgets_router, categories as categories_router
from app.routers import accounts as accounts_router
from app.routers import goals as goals_router
from app.routers import recurring, transactions as transactions_router, user

app = FastAPI(
    title=config.PROJECT_NAME,
    description=config.PROJECT_DESCRIPTION,
    version=config.PROJECT_VERSION,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

Base.metadata.create_all(bind=engine)

app.include_router(user.router)
app.include_router(accounts_router.router)
app.include_router(categories_router.router)
app.include_router(transactions_router.router)
app.include_router(budgets_router.router)
app.include_router(goals_router.router)
app.include_router(recurring.router)
app.include_router(analytics.router)


@app.get("/health", tags=["Sistema"])
def health():
    return {"status": "ok", "version": config.PROJECT_VERSION}
