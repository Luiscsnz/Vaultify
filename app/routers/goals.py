from datetime import datetime, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.core.errors import bad_request, get_owned_or_404
from app.db.database import get_db
from app.models.goals import Goal
from app.models.users import User
from app.schemas.common import DeleteResult
from app.schemas.goal import (
    GoalContribution,
    GoalCreate,
    GoalResponse,
    GoalUpdate,
)

router = APIRouter(prefix="/api/goals", tags=["Metas"])


def _to_response(goal: Goal) -> GoalResponse:
    data = GoalResponse.model_validate(goal)

    target = Decimal(goal.target_amount or 0)
    current = Decimal(goal.current_amount or 0)

    data.progress = float(min(current / target * 100, Decimal("100"))) if target > 0 else 0.0
    data.remaining = max(target - current, Decimal("0"))
    data.is_completed = target > 0 and current >= target

    if goal.target_date:
        target_date = goal.target_date
        if target_date.tzinfo is None:
            target_date = target_date.replace(tzinfo=timezone.utc)
        data.days_left = (target_date - datetime.now(timezone.utc)).days

    return data


@router.get("", response_model=list[GoalResponse])
def list_goals(
    include_archived: bool = Query(default=False),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Goal).filter(Goal.user_id == current_user.id)
    if not include_archived:
        query = query.filter(Goal.is_archived.is_(False))

    goals = query.order_by(Goal.is_archived, Goal.target_date.nullslast(), Goal.id).all()
    return [_to_response(goal) for goal in goals]


@router.post("", response_model=GoalResponse, status_code=status.HTTP_201_CREATED)
def create_goal(
    payload: GoalCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.current_amount < 0:
        raise bad_request("El monto acumulado no puede ser negativo")

    goal = Goal(user_id=current_user.id, **payload.model_dump())
    db.add(goal)
    db.commit()
    db.refresh(goal)
    return _to_response(goal)


@router.get("/{goal_id}", response_model=GoalResponse)
def get_goal(
    goal_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    goal = get_owned_or_404(db, Goal, goal_id, current_user.id, "Meta")
    return _to_response(goal)


@router.patch("/{goal_id}", response_model=GoalResponse)
def update_goal(
    goal_id: int,
    payload: GoalUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    goal = get_owned_or_404(db, Goal, goal_id, current_user.id, "Meta")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(goal, field, value)

    db.commit()
    db.refresh(goal)
    return _to_response(goal)


@router.post("/{goal_id}/contribute", response_model=GoalResponse)
def contribute(
    goal_id: int,
    payload: GoalContribution,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Suma (o resta, con monto negativo) al acumulado de la meta."""
    goal = get_owned_or_404(db, Goal, goal_id, current_user.id, "Meta")

    if payload.amount == 0:
        raise bad_request("El aporte no puede ser cero")

    new_amount = Decimal(goal.current_amount or 0) + payload.amount
    if new_amount < 0:
        raise bad_request("El acumulado no puede quedar negativo")

    goal.current_amount = new_amount
    db.commit()
    db.refresh(goal)
    return _to_response(goal)


@router.delete("/{goal_id}", response_model=DeleteResult)
def delete_goal(
    goal_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    goal = get_owned_or_404(db, Goal, goal_id, current_user.id, "Meta")
    db.delete(goal)
    db.commit()
    return DeleteResult(id=goal_id, message="Meta eliminada")
