from enum import Enum


class AccountType(str, Enum):
    cash = "cash"
    bank = "bank"
    savings = "savings"
    credit_card = "credit_card"
    investment = "investment"
    other = "other"


class CategoryType(str, Enum):
    income = "income"
    expense = "expense"


class TransactionType(str, Enum):
    income = "income"
    expense = "expense"
    transfer = "transfer"


class Frequency(str, Enum):
    daily = "daily"
    weekly = "weekly"
    monthly = "monthly"
    yearly = "yearly"
