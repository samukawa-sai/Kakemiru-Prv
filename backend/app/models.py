from pydantic import BaseModel, Field


CATEGORIES = [
    "家賃",
    "食費",
    "外食",
    "コンビニ",
    "日用品",
    "交通費",
    "教育",
    "サブスク",
    "交際費",
    "その他",
]


class ExpenseIn(BaseModel):
    date: str
    name: str = Field(min_length=1, max_length=80)
    category: str = "その他"
    amount: int = Field(gt=0)
    memo: str = ""
    source: str = "manual"
    is_public_excluded: bool = False
    is_diagnosis_excluded: bool = False


class Expense(ExpenseIn):
    id: int
    created_at: str


class Profile(BaseModel):
    nickname: str
    income: int
    region: str
    age_group: str
    household: str
    occupation: str


class AiExpenseCandidate(BaseModel):
    date: str | None = None
    name: str
    category: str = "その他"
    amount: int
    memo: str = ""


class AiParseResult(BaseModel):
    candidates: list[AiExpenseCandidate]
    raw_text: str = ""
    confidence_note: str = ""
