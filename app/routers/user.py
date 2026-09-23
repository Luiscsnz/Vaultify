from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.core.errors import conflict, not_found
from app.db.database import get_db
from app.models.users import User
from app.schemas.common import DeleteResult
from app.schemas.user import UserCreate, UserResponse, UserUpdate

router = APIRouter(prefix="/api/users", tags=["Usuarios"])


def _email_taken(db: Session, email: str, exclude_id: int | None = None) -> bool:
    query = db.query(User).filter(User.email == email)
    if exclude_id is not None:
        query = query.filter(User.id != exclude_id)
    return query.first() is not None


def _username_taken(db: Session, username: str, exclude_id: int | None = None) -> bool:
    query = db.query(User).filter(User.username == username)
    if exclude_id is not None:
        query = query.filter(User.id != exclude_id)
    return query.first() is not None


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    """Perfil activo. Sin login, se resuelve por header X-User-Id."""
    return current_user


@router.patch("/me", response_model=UserResponse)
def update_me(
    payload: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return _apply_update(db, current_user, payload)


@router.get("", response_model=list[UserResponse])
def list_users(db: Session = Depends(get_db)):
    return db.query(User).order_by(User.id).all()


@router.post("", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def create_user(payload: UserCreate, db: Session = Depends(get_db)):
    if _email_taken(db, payload.email):
        raise conflict("Ya existe un usuario con ese correo")
    if payload.username and _username_taken(db, payload.username):
        raise conflict("Ese nombre de usuario ya está en uso")

    user = User(**payload.model_dump())
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.get("/{user_id}", response_model=UserResponse)
def get_user(user_id: int, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if user is None:
        raise not_found("Usuario", user_id)
    return user


@router.patch("/{user_id}", response_model=UserResponse)
def update_user(user_id: int, payload: UserUpdate, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if user is None:
        raise not_found("Usuario", user_id)
    return _apply_update(db, user, payload)


@router.delete("/{user_id}", response_model=DeleteResult)
def delete_user(user_id: int, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if user is None:
        raise not_found("Usuario", user_id)

    db.delete(user)
    db.commit()
    return DeleteResult(id=user_id, message="Usuario eliminado")


def _apply_update(db: Session, user: User, payload: UserUpdate) -> User:
    data = payload.model_dump(exclude_unset=True)

    if "email" in data and _email_taken(db, data["email"], exclude_id=user.id):
        raise conflict("Ya existe un usuario con ese correo")
    if (
        data.get("username")
        and _username_taken(db, data["username"], exclude_id=user.id)
    ):
        raise conflict("Ese nombre de usuario ya está en uso")

    for field, value in data.items():
        setattr(user, field, value)

    db.commit()
    db.refresh(user)
    return user
