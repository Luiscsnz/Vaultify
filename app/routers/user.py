from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.models.users import User
from app.schemas.user import UserCreate

router = APIRouter()

@router.post("/users")
def create_user(user: UserCreate, db: Session = Depends(get_db)):
    db_user = User(email=user.email, password=user.password)
    
    existing_user = db.query(User).filter(User.email == user.email).first()

    if existing_user:
        return {"error": "email already exists"}

    db.add(db_user)
    db.commit()
    db.refresh(db_user)

    return db_user


@router.get("/users")
def list_users(db: Session = Depends(get_db)):
    return db.query(User).all()

@router.delete("/users/{user_id}")
def delete_user(user_id: int, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()

    if not user:
        return {"error": "User not found"}

    db.delete(user)
    db.commit()

    return {"message": "User deleted"}

@router.put("/users/{user_id}")
def update_user(user_id: int, email: str, password: str, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()

    if not user:
        return {"error": "User not found"}

    user.email = email
    user.password = password

    db.commit()
    db.refresh(user)

    return user