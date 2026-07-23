from pydantic import BaseModel


class AccountCreate(BaseModel):
    user_id: int 
    name: str
    type: str
    initial_balance: int 
    currency: str
    
    
class AccountDelete(BaseModel):
    account_id: int
    user_id: int 
    name: str
    
    
class AccountUpdate(BaseModel):
    account_id: int
    account_name: str
    account_type: str
    account_initial_balance: int
    account_currency:str
    

