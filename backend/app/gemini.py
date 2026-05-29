from google import genai
from google.genai import types
from pydantic import ValidationError

from .config import get_settings
from .models import CATEGORIES, AiParseResult


SYSTEM_PROMPT = f"""
あなたは日本語の家計簿入力アシスタントです。
レシート、決済スクリーンショット、EC注文画像、メモ画像、または自由文から支出を抽出してください。

抽出ルール:
- 税込合計、支払金額、合計額を優先する
- 商品明細しかない場合は複数候補に分ける
- 金額は日本円の整数にする
- 日付が不明な場合は null にする
- category は必ず次のいずれかにする: {", ".join(CATEGORIES)}
- 曖昧な点は confidence_note に短く書く
"""


def _schema_config() -> dict:
    return {
        "response_mime_type": "application/json",
        "response_json_schema": AiParseResult.model_json_schema(),
    }


def _legacy_schema_config() -> types.GenerateContentConfig:
    return types.GenerateContentConfig(
        response_mime_type="application/json",
        response_schema=AiParseResult,
    )


async def parse_with_gemini(*, text: str | None, image_bytes: bytes | None, mime_type: str | None) -> dict:
    settings = get_settings()
    if not settings.gemini_api_key:
        raise RuntimeError("GEMINI_API_KEY is not configured.")

    client = genai.Client(api_key=settings.gemini_api_key)
    contents: list[str | types.Part] = []

    if image_bytes and mime_type:
        contents.append(types.Part.from_bytes(data=image_bytes, mime_type=mime_type))

    user_text = text.strip() if text else ""
    contents.append(
        f"{SYSTEM_PROMPT}\n\n入力テキスト:\n{user_text or '画像から読み取ってください。'}"
    )

    try:
        response = client.models.generate_content(
            model=settings.gemini_model,
            contents=contents,
            config=_schema_config(),
        )
    except (TypeError, ValueError):
        response = client.models.generate_content(
            model=settings.gemini_model,
            contents=contents,
            config=_legacy_schema_config(),
        )

    try:
        parsed = AiParseResult.model_validate_json(response.text or "{}")
    except ValidationError as exc:
        raise RuntimeError(f"Gemini returned invalid structured data: {exc}") from exc

    return parsed.model_dump()
