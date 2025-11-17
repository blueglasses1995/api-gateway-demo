# REST API CRUD サンプル

DynamoDB を使った完全な CRUD 操作の例です。

## デプロイ方法

```bash
# 依存関係のインストール
cd src
npm init -y
npm install @aws-sdk/client-dynamodb @aws-sdk/lib-dynamodb
cd ..

# ビルド
sam build

# デプロイ
sam deploy --guided
```

## API エンドポイント

### ユーザー一覧取得
```bash
curl https://<api-id>.execute-api.ap-northeast-1.amazonaws.com/Prod/users
```

### ユーザー作成
```bash
curl -X POST https://<api-id>.execute-api.ap-northeast-1.amazonaws.com/Prod/users \
  -H "Content-Type: application/json" \
  -d '{"name": "Alice", "email": "alice@example.com"}'
```

### ユーザー詳細取得
```bash
curl https://<api-id>.execute-api.ap-northeast-1.amazonaws.com/Prod/users/{userId}
```

### ユーザー削除
```bash
curl -X DELETE https://<api-id>.execute-api.ap-northeast-1.amazonaws.com/Prod/users/{userId}
```
