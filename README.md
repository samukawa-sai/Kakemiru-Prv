# Kakemiru

AIがレシート画像、決済スクショ、自由文から支出候補を作る家計簿PWAです。iPhoneのホーム画面追加に対応し、Docker上でPythonバックエンドと静的フロントをまとめて配信します。

## 構成

- `backend/`: FastAPI、SQLite、Gemini API連携
- `frontend/`: HTML/CSS/JavaScript、PWA manifest、Service Worker
- `Dockerfile` / `docker-compose.yml`: コンテナ起動用

## 起動

1. `.env.example` を `.env` にコピーし、`GEMINI_API_KEY` を設定します。
2. Dockerで起動します。

```bash
docker compose up --build
```

3. ブラウザで `http://localhost:8000` を開きます。

## 主な機能

- 手動入力、テキストAI入力、画像AI入力
- 支出一覧、カテゴリ絞り込み、月移動、検索、削除
- 月次分析、カテゴリ別集計
- プロフィール/収入設定のAPI
- PWA対応、iPhoneホーム画面追加向けアイコン設定

## Gemini連携

`POST /api/ai/parse` に `text` または `image` を送ると、Geminiが次のような支出候補を返します。

```json
{
  "candidates": [
    {
      "date": "2026-05-22",
      "name": "午後の紅茶レモンティー",
      "category": "コンビニ",
      "amount": 150,
      "memo": "スクショから抽出"
    }
  ]
}
```
