from fastapi import HTTPException, status
from sqlalchemy.orm import Query, Session

from app.db.database import Base


def not_found(entity: str, entity_id: int) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"{entity} {entity_id} no encontrado",
    )


def bad_request(detail: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=detail)


def conflict(detail: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_409_CONFLICT, detail=detail)


def get_owned_or_404(
    db: Session,
    model: type[Base],
    entity_id: int,
    user_id: int,
    entity_name: str,
) -> Base:
    """Devuelve el registro sólo si pertenece al usuario; si no, 404."""
    instance = (
        db.query(model)
        .filter(model.id == entity_id, model.user_id == user_id)
        .first()
    )
    if instance is None:
        raise not_found(entity_name, entity_id)
    return instance


def scoped(query: Query, model: type[Base], user_id: int) -> Query:
    return query.filter(model.user_id == user_id)
