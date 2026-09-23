from fastapi import Depends, Header, HTTPException, status
from sqlalchemy.orm import Session

from app.core import config
from app.db.database import get_db
from app.models.users import User

DEFAULT_USER_EMAIL = "demo@vaultify.app"


def _create_default_user(db: Session) -> User:
    """Crea el usuario inicial cuando la base todavía está vacía.

    Existe sólo mientras no haya login: permite que el frontend funcione
    contra una base recién migrada sin pasos manuales.
    """
    user = User(
        email=DEFAULT_USER_EMAIL,
        password="",
        username="demo",
        first_name="Usuario",
        last_name="Vaultify",
        currency=config.DEFAULT_CURRENCY,
        timezone=config.DEFAULT_TIMEZONE,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def get_current_user(
    x_user_id: int | None = Header(default=None, alias="X-User-Id"),
    db: Session = Depends(get_db),
) -> User:
    """Resuelve el usuario dueño de los datos de la petición.

    TODO(login): reemplazar el header por la validación del token de sesión.
    Ningún router necesita cambiar cuando eso ocurra: todos dependen de
    esta función y reciben el `User` ya resuelto.
    """
    if x_user_id is not None:
        user = db.query(User).filter(User.id == x_user_id).first()
        if user is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"El usuario {x_user_id} no existe",
            )
        return user

    user = db.query(User).order_by(User.id).first()
    if user is None:
        user = _create_default_user(db)
    return user
