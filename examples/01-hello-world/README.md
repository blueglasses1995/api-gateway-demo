# Hello World サンプル

最もシンプルな Lambda + API Gateway の例です。

## デプロイ方法

```bash
# ビルド
sam build

# ローカルテスト
sam local start-api

# AWSにデプロイ
sam deploy --guided
```

## テスト

```bash
# ローカル
curl http://localhost:3000/hello
curl "http://localhost:3000/hello?name=Lambda"

# AWS
curl https://<your-api-id>.execute-api.ap-northeast-1.amazonaws.com/Prod/hello
```
