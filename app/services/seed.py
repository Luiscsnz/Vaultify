from sqlalchemy.orm import Session

from app.core.enums import CategoryType
from app.models.categories import Category

# Colores tomados de la paleta categórica del frontend (src/lib/palette.ts)
# para que la UI no tenga que inventar un color al pintar los gráficos.
DEFAULT_CATEGORIES: list[dict] = [
    {"name": "Alimentación", "type": CategoryType.expense, "icon": "utensils", "color": "#eb6834"},
    {"name": "Transporte", "type": CategoryType.expense, "icon": "car", "color": "#2a78d6"},
    {"name": "Vivienda", "type": CategoryType.expense, "icon": "home", "color": "#4a3aa7"},
    {"name": "Servicios", "type": CategoryType.expense, "icon": "zap", "color": "#eda100"},
    {"name": "Salud", "type": CategoryType.expense, "icon": "heart-pulse", "color": "#e34948"},
    {"name": "Educación", "type": CategoryType.expense, "icon": "graduation-cap", "color": "#1baf7a"},
    {"name": "Entretenimiento", "type": CategoryType.expense, "icon": "clapperboard", "color": "#e87ba4"},
    {"name": "Compras", "type": CategoryType.expense, "icon": "shopping-bag", "color": "#008300"},
    {"name": "Suscripciones", "type": CategoryType.expense, "icon": "repeat", "color": "#2a78d6"},
    {"name": "Otros gastos", "type": CategoryType.expense, "icon": "ellipsis", "color": "#898781"},
    {"name": "Salario", "type": CategoryType.income, "icon": "briefcase", "color": "#1baf7a"},
    {"name": "Freelance", "type": CategoryType.income, "icon": "laptop", "color": "#2a78d6"},
    {"name": "Inversiones", "type": CategoryType.income, "icon": "trending-up", "color": "#008300"},
    {"name": "Regalos", "type": CategoryType.income, "icon": "gift", "color": "#e87ba4"},
    {"name": "Otros ingresos", "type": CategoryType.income, "icon": "ellipsis", "color": "#898781"},
]


def seed_default_categories(db: Session, user_id: int) -> list[Category]:
    """Crea las categorías base que falten. No duplica ni pisa las existentes."""
    existing = {
        (name.lower(), type_)
        for name, type_ in db.query(Category.name, Category.type)
        .filter(Category.user_id == user_id)
        .all()
    }

    created: list[Category] = []
    for item in DEFAULT_CATEGORIES:
        key = (item["name"].lower(), item["type"].value)
        if key in existing:
            continue
        category = Category(
            user_id=user_id,
            name=item["name"],
            type=item["type"].value,
            icon=item["icon"],
            color=item["color"],
        )
        db.add(category)
        created.append(category)

    if created:
        db.commit()
        for category in created:
            db.refresh(category)

    return created
