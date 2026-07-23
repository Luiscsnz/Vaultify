from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.models.categories import Category
from app.schemas.categories import CategoryCreate, CategoryDelete, CategoryUpdate

router = APIRouter()

@router.post("/create_categories")
def create_categories(category: CategoryCreate, db:Session=Depends(get_db)):
    category = Category(user_id=category.user_id, name=category.name,
                        type=category.type, parent_id=category.parent_id)
    
    existing_category = db.query(Category).filter(Category.name == category.name).first()
    
    if existing_category:
        return {"message": "This category already exists."}
    
    db.add(category)
    db.commit()
    db.refresh(category)
    
    return category
    
@router.get("/list_categories")
def list_categories(db:Session=Depends(get_db)):
    return db.query(Category).all()
    
@router.delete("/delete_categories")
def delete_category(category_delete: CategoryDelete, db: Session=Depends(get_db)):
    category = db.query(Category).filter(category_delete.category_id == Category.id).first()
    
    if not category:
        return {"message":"This category doesn't exists"}
    
    db.delete(category)
    db.commit()
    
    return {"message": "category deleted succesfully"}

@router.put("/update_category")
def update_category(update_category: CategoryUpdate, db:Session=Depends(get_db)):
    category = db.query(Category).filter(Category.id == update_category.category_id).first()
    
    if not category:
        return {"message": "This category doesnt exists"}
    
    category.name = update_category.name
    category.type = update_category.type
    
    db.commit()
    db.refresh(category)
    
    return category

    