from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.models.accounts import Account
from app.schemas.accounts import AccountCreate, AccountDelete, AccountUpdate

router = APIRouter()

@router.post("/create_account")
def create_account(account: AccountCreate, db: Session = Depends(get_db)):
    db_account = Account(user_id=account.user_id, name=account.name, type=account.type, 
                         initial_balance=account.initial_balance, currency=account.currency)
    
    db.add(db_account)
    db.commit()
    db.refresh(db_account)
    
@router.get("/get_accounts")
def get_accounts(db: Session=Depends(get_db)):
    return db.query(Account).all()

@router.delete("/delete_account")
def delete_account(account_delete: AccountDelete, db: Session = Depends(get_db)):
    account = db.query(Account).filter(Account.id == account_delete.account_id).first()
    
    if not account:
        return {"message": "Account not found"}
    
    db.delete(account)
    db.commit()
    
    return {"message": "Account deleted: {account_id}"}
    
@router.put("/update_account")
def update_account(account_update: AccountUpdate,  db: Session = Depends(get_db)):
    account = db.query(Account).filter(Account.id == account_update.account_id).first()
    
    if not account:
        return {"message": "Account not found"}
    
    account.name = account_update.account_name
    account.type = account_update.account_type
    account.initial_balance = account_update.account_initial_balance
    account.currency = account_update.account_currency
    
    db.commit()
    db.refresh(account)
    
    return account
    