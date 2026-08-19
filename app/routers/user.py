from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.models.users import User
from app.schemas.user import UserCreate, UserDelete, UserUpdate

router = APIRouter()

@router.post("/create_users")
def create_user(user_create: UserCreate, db: Session = Depends(get_db)):
    user = User(email=user_create.user_email, password=user_create.user_password)
    
    existing_user = db.query(User).filter(User.email == user.email).first()

    if existing_user:
        return {"error": "email already exists"}

    db.add(user)
    db.commit()
    db.refresh(user)

    return user


@router.get("/get_users")
def list_users(db: Session = Depends(get_db)):
    return db.query(User).all()

@router.delete("/delete_users")
def delete_user(user_id: int, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()

    if not user:
        return {"error": "User not found"}

    db.delete(user)
    db.commit()

    return {"message": "User deleted"}

@router.put("/update_users")
def update_user(user_update:UserUpdate, db: Session = Depends(get_db)):

    user = db.query(User).filter(User.id == user_update.user_id).first()

    if not user:
        return {"error": "User not found"}

    user.first_name = user_update.user_first_name
    user.last_name = user_update.user_last_name
    user.email = user_update.user_email
    user.password = user_update.user_password
    user.username = user_update.username
    user.currency = user_update.currency
    user.timezone = user_update.timezone
    user.is_active = user_update.is_active

    db.commit()
    db.refresh(user)

    return user
