from datetime import date
from pathlib import Path
import re

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from .config import get_settings
from .db import connect, init_db, row_to_dict
from .gemini import parse_with_gemini
from .models import CATEGORIES, AiParseResult, Expense, ExpenseIn, Profile

app = FastAPI(title="Kakemiru API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def normalize_ai_date(value: str | None) -> str:
    if not value:
        return date.today().isoformat()
    if re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        return value
    match = re.fullmatch(r"(\d{1,2})/(\d{1,2})", value)
    if match:
        month, day = (int(match.group(1)), int(match.group(2)))
        return date(date.today().year, month, day).isoformat()
    return date.today().isoformat()


@app.on_event("startup")
def startup() -> None:
    init_db()


@app.get("/api/health")
def health() -> dict:
    return {"ok": True}


@app.get("/api/categories")
def categories() -> list[str]:
    return CATEGORIES


@app.get("/api/profile", response_model=Profile)
def get_profile() -> dict:
    with connect() as conn:
        return row_to_dict(conn.execute("SELECT * FROM profile WHERE id = 1").fetchone())


@app.put("/api/profile", response_model=Profile)
def update_profile(profile: Profile) -> dict:
    with connect() as conn:
        conn.execute(
            """
            UPDATE profile
            SET nickname = ?, income = ?, region = ?, age_group = ?, household = ?, occupation = ?
            WHERE id = 1
            """,
            (
                profile.nickname,
                profile.income,
                profile.region,
                profile.age_group,
                profile.household,
                profile.occupation,
            ),
        )
        return row_to_dict(conn.execute("SELECT * FROM profile WHERE id = 1").fetchone())


@app.get("/api/expenses", response_model=list[Expense])
def list_expenses(month: str | None = None, q: str | None = None, category: str | None = None) -> list[dict]:
    clauses: list[str] = []
    params: list[str] = []
    if month:
        clauses.append("date LIKE ?")
        params.append(f"{month}%")
    if q:
        clauses.append("name LIKE ?")
        params.append(f"%{q}%")
    if category and category != "すべて":
        clauses.append("category = ?")
        params.append(category)

    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    with connect() as conn:
        rows = conn.execute(f"SELECT * FROM expenses {where} ORDER BY date DESC, id DESC", params).fetchall()
        return [row_to_dict(row) for row in rows]


@app.post("/api/expenses", response_model=Expense)
def create_expense(expense: ExpenseIn) -> dict:
    if expense.category not in CATEGORIES:
        expense.category = "その他"

    with connect() as conn:
        cursor = conn.execute(
            """
            INSERT INTO expenses
              (date, name, category, amount, memo, source, is_public_excluded, is_diagnosis_excluded)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                expense.date,
                expense.name,
                expense.category,
                expense.amount,
                expense.memo,
                expense.source,
                int(expense.is_public_excluded),
                int(expense.is_diagnosis_excluded),
            ),
        )
        row = conn.execute("SELECT * FROM expenses WHERE id = ?", (cursor.lastrowid,)).fetchone()
        return row_to_dict(row)


@app.delete("/api/expenses/{expense_id}")
def delete_expense(expense_id: int) -> dict:
    with connect() as conn:
        cursor = conn.execute("DELETE FROM expenses WHERE id = ?", (expense_id,))
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="Expense not found")
    return {"ok": True}


@app.get("/api/analytics")
def analytics(month: str) -> dict:
    with connect() as conn:
        profile = row_to_dict(conn.execute("SELECT * FROM profile WHERE id = 1").fetchone())
        rows = conn.execute("SELECT * FROM expenses WHERE date LIKE ?", (f"{month}%",)).fetchall()

    expenses = [row_to_dict(row) for row in rows]
    normal = sum(item["amount"] for item in expenses if not item["is_diagnosis_excluded"])
    excluded = sum(item["amount"] for item in expenses if item["is_diagnosis_excluded"])
    by_category: dict[str, int] = {}
    for item in expenses:
        by_category[item["category"]] = by_category.get(item["category"], 0) + item["amount"]

    income = profile["income"]
    savings = income - normal
    return {
        "month": month,
        "income": income,
        "normal_expense": normal,
        "excluded_expense": excluded,
        "total_expense": normal + excluded,
        "fixed_expense": sum(item["amount"] for item in expenses if item["category"] in ["家賃", "サブスク"]),
        "variable_expense": sum(item["amount"] for item in expenses if item["category"] not in ["家賃", "サブスク"]),
        "savings": max(savings, 0),
        "investment": 0,
        "savings_rate": round(max(savings, 0) / income * 100, 1) if income else 0,
        "investment_rate": 0,
        "balance": savings,
        "by_category": sorted(by_category.items(), key=lambda item: item[1], reverse=True),
    }


@app.post("/api/ai/parse", response_model=AiParseResult)
async def ai_parse(text: str | None = Form(default=None), image: UploadFile | None = File(default=None)) -> dict:
    image_bytes = await image.read() if image else None
    try:
        parsed = await parse_with_gemini(
            text=text,
            image_bytes=image_bytes,
            mime_type=image.content_type if image else None,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Gemini parsing failed: {exc}") from exc

    candidates = parsed.get("candidates", [])
    for candidate in candidates:
        candidate["date"] = normalize_ai_date(candidate.get("date"))
        if candidate.get("category") not in CATEGORIES:
            candidate["category"] = "その他"
    return {
        "candidates": candidates,
        "raw_text": parsed.get("raw_text", ""),
        "confidence_note": parsed.get("confidence_note", ""),
    }


settings = get_settings()
frontend_dir = Path(settings.frontend_dir)
if not frontend_dir.exists():
    frontend_dir = Path(__file__).resolve().parents[2] / "frontend"

app.mount("/", StaticFiles(directory=frontend_dir, html=True), name="frontend")
