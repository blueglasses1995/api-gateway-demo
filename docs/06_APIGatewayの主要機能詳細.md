# 06. API Gateway の主要機能詳細

## 📖 この章で学ぶこと

API Gateway の各機能について詳細に解説します。各項目について以下を説明します:
- 機能の詳細
- メリット・デメリット
- ユースケース
- 技術的原理（図解付き）

---

## 1. API の種類: REST API vs HTTP API vs WebSocket API

### 📝 機能の詳細

API Gateway には3つのタイプがあります。

```
┌──────────────────────────────────────────────────────┐
│              API Gateway の種類                       │
└──────────────────────────────────────────────────────┘

① REST API (v1)
   ・最も機能が豊富
   ・リクエスト/レスポンス変換
   ・API キー、使用量プランなど
   ・価格: やや高い

② HTTP API (v2)
   ・シンプル・高速・低コスト
   ・基本的な機能のみ
   ・価格: REST API の約1/3

③ WebSocket API
   ・双方向通信
   ・リアルタイムアプリ向け
   ・チャット、ゲームなど
```

---

### 比較表

| 機能 | REST API | HTTP API | WebSocket API |
|------|----------|----------|---------------|
| **価格** | $3.50/百万 | $1.00/百万 | $1.00/百万 + 接続料金 |
| **レイテンシ** | 通常 | 低い | リアルタイム |
| **認証** | API Key, IAM, Cognito, Lambda Auth | IAM, Cognito, Lambda Auth | IAM, Lambda Auth |
| **リクエスト変換** | ✅ | ❌ | ❌ |
| **使用量プラン** | ✅ | ❌ | ❌ |
| **API キャッシング** | ✅ | ❌ | ❌ |
| **ユースケース** | フル機能が必要な API | シンプルな API | チャット、ゲーム、通知 |

---

### ✅ メリット・デメリット

**REST API:**
- ✅ 機能が豊富
- ✅ 細かい制御が可能
- ❌ 高価
- ❌ 設定が複雑

**HTTP API:**
- ✅ 低コスト（REST の 1/3）
- ✅ 低レイテンシ
- ✅ シンプル
- ❌ 機能が限定的

**WebSocket API:**
- ✅ リアルタイム通信
- ✅ 双方向通信
- ❌ 実装が複雑
- ❌ 接続維持のコスト

---

### 🎯 ユースケース

| ユースケース | 推奨タイプ |
|-------------|-----------|
| **シンプルな REST API** | HTTP API |
| **API キー管理が必要** | REST API |
| **リクエスト変換が必要** | REST API |
| **チャットアプリ** | WebSocket API |
| **リアルタイム通知** | WebSocket API |
| **コスト最重視** | HTTP API |

---

### 🔬 技術的原理

**HTTP API のパフォーマンス向上の仕組み:**

```
【REST API のフロー】
リクエスト
  → CloudFront
  → API Gateway (多機能ルーティング)
  → マッピングテンプレート処理
  → リクエスト変換
  → Lambda
  → レスポンス変換
  → クライアント

所要時間: 50-100ms


【HTTP API のフロー】
リクエスト
  → CloudFront
  → API Gateway (軽量ルーティング)
  → Lambda (直接統合)
  → クライアント

所要時間: 30-70ms (高速化)
```

---

### 💻 実装例

**HTTP API の作成 (SAM):**

```yaml
Resources:
  HttpApi:
    Type: AWS::Serverless::HttpApi
    Properties:
      CorsConfiguration:
        AllowOrigins:
          - "https://example.com"
        AllowMethods:
          - GET
          - POST
        AllowHeaders:
          - Content-Type
          - Authorization

  MyFunction:
    Type: AWS::Serverless::Function
    Properties:
      CodeUri: my-function/
      Handler: index.handler
      Runtime: nodejs18.x
      Events:
        ApiEvent:
          Type: HttpApi
          Properties:
            ApiId: !Ref HttpApi
            Path: /users
            Method: get
```

---

## 2. 認証・認可

### 📝 機能の詳細

API Gateway は複数の認証方法をサポートしています。

```
┌────────────────────────────────────────────┐
│        API Gateway 認証方法                │
└────────────────────────────────────────────┘

① API Key
   ・シンプルな認証
   ・使用量プランと組み合わせ

② IAM 認証
   ・AWS リソース間の認証
   ・Signature V4

③ Cognito Authorizer
   ・ユーザープール認証
   ・JWT トークン検証

④ Lambda Authorizer (カスタム)
   ・独自の認証ロジック
   ・JWT、OAuth など
```

---

### 🔬 技術的原理

**Lambda Authorizer の動作フロー:**

```
クライアント
  │
  │ リクエスト (Authorization: Bearer <token>)
  ▼
┌────────────────────────────────┐
│ API Gateway                    │
└────────────────────────────────┘
  │
  │ トークンを Lambda Authorizer に送信
  ▼
┌────────────────────────────────┐
│ Lambda Authorizer              │
│ ・トークンを検証               │
│ ・JWTデコード                  │
│ ・DBでユーザー確認             │
└────────────────────────────────┘
  │
  │ IAM ポリシーを返却
  ▼
{
  "principalId": "user123",
  "policyDocument": {
    "Version": "2012-10-17",
    "Statement": [{
      "Action": "execute-api:Invoke",
      "Effect": "Allow",  // または Deny
      "Resource": "arn:aws:execute-api:..."
    }]
  },
  "context": {
    "userId": "user123",
    "role": "admin"
  }
}
  │
  ▼
API Gateway
  │
  │ 認証OK → バックエンドの Lambda を実行
  │ 認証NG → 401/403 を返却
  ▼
クライアント
```

**Lambda Authorizer のキャッシング:**

```
┌─────────────────────────────────────────┐
│ Lambda Authorizer の結果をキャッシュ     │
│                                         │
│ キャッシュキー: トークン文字列           │
│ TTL: 0-3600秒 (設定可能)                │
└─────────────────────────────────────────┘

メリット:
✅ 同じトークンの場合、Authorizer を再実行しない
✅ レイテンシ削減
✅ Lambda 実行コスト削減

注意:
❌ トークンの無効化が即座に反映されない
```

---

### 💻 実装例

**Lambda Authorizer の実装:**

```javascript
// authorizer.js
exports.handler = async (event) => {
    const token = event.authorizationToken; // "Bearer <token>"

    try {
        // トークンを検証（JWT など）
        const decoded = verifyToken(token);

        // IAM ポリシーを生成
        return generatePolicy(decoded.userId, 'Allow', event.methodArn, {
            userId: decoded.userId,
            role: decoded.role,
        });
    } catch (err) {
        // 認証失敗
        return generatePolicy('user', 'Deny', event.methodArn);
    }
};

function generatePolicy(principalId, effect, resource, context = {}) {
    return {
        principalId,
        policyDocument: {
            Version: '2012-10-17',
            Statement: [{
                Action: 'execute-api:Invoke',
                Effect: effect,
                Resource: resource,
            }],
        },
        context, // Lambda に渡される追加情報
    };
}

function verifyToken(token) {
    // JWT 検証ロジック（例: jsonwebtoken ライブラリ使用）
    const jwt = require('jsonwebtoken');
    const decoded = jwt.verify(token.replace('Bearer ', ''), process.env.JWT_SECRET);
    return decoded;
}
```

**template.yaml:**

```yaml
Resources:
  MyAuthorizer:
    Type: AWS::Serverless::Function
    Properties:
      CodeUri: authorizer/
      Handler: authorizer.handler
      Runtime: nodejs18.x
      Environment:
        Variables:
          JWT_SECRET: your-secret-key

  MyApi:
    Type: AWS::Serverless::Api
    Properties:
      StageName: prod
      Auth:
        DefaultAuthorizer: LambdaTokenAuthorizer
        Authorizers:
          LambdaTokenAuthorizer:
            FunctionArn: !GetAtt MyAuthorizer.Arn
            FunctionPayloadType: TOKEN
            Identity:
              Header: Authorization
              ReauthorizeEvery: 300  # キャッシュTTL (秒)

  MyFunction:
    Type: AWS::Serverless::Function
    Properties:
      CodeUri: my-function/
      Handler: index.handler
      Runtime: nodejs18.x
      Events:
        ApiEvent:
          Type: Api
          Properties:
            RestApiId: !Ref MyApi
            Path: /users
            Method: get
```

**Lambda 関数で認証情報を使用:**

```javascript
// my-function/index.js
exports.handler = async (event) => {
    // Authorizer から渡された情報を取得
    const userId = event.requestContext.authorizer.userId;
    const role = event.requestContext.authorizer.role;

    console.log(`User ${userId} with role ${role} is accessing this API`);

    // ユーザー情報を元に処理
    return {
        statusCode: 200,
        body: JSON.stringify({
            message: `Hello, ${userId}!`,
            role,
        }),
    };
};
```

---

## 3. スロットリングとクォータ管理

### 📝 機能の詳細

API Gateway は**リクエスト数を制限**してシステムを保護します。

```
┌─────────────────────────────────────────┐
│     スロットリングの仕組み               │
└─────────────────────────────────────────┘

① アカウントレベル
   ・デフォルト: 10,000 req/秒
   ・バースト: 5,000 req

② ステージレベル
   ・ステージごとに制限設定可能

③ メソッドレベル
   ・API ごとに細かく制限

④ 使用量プラン（REST API のみ）
   ・API キーごとに制限
   ・レート制限、クォータ設定
```

---

### 🔬 技術的原理

**トークンバケットアルゴリズム:**

```
┌────────────────────────────────────────┐
│   トークンバケット (Token Bucket)      │
│                                        │
│   容量: 5,000 トークン (バースト)       │
│   補充レート: 10,000 トークン/秒       │
└────────────────────────────────────────┘

【通常時】
バケット: ████████████████████ (満タン)
リクエスト → トークン消費 → 処理

【バースト時】
短時間に 5,000 リクエスト
→ バケットが空になる
→ 超過分は 429 (Too Many Requests)

【バケットの補充】
10,000 トークン/秒で補充
→ 持続的なトラフィックに対応
```

**スロットリングのレスポンス:**

```
HTTP/1.1 429 Too Many Requests
Content-Type: application/json

{
  "message": "Rate exceeded"
}
```

---

### 💻 実装例

**使用量プランの設定 (REST API):**

```yaml
Resources:
  MyApi:
    Type: AWS::Serverless::Api
    Properties:
      StageName: prod
      MethodSettings:
        - ResourcePath: "/*"
          HttpMethod: "*"
          ThrottlingRateLimit: 100   # 100 req/秒
          ThrottlingBurstLimit: 200  # バースト200

  UsagePlan:
    Type: AWS::ApiGateway::UsagePlan
    Properties:
      ApiStages:
        - ApiId: !Ref MyApi
          Stage: prod
      Throttle:
        RateLimit: 100
        BurstLimit: 200
      Quota:
        Limit: 10000  # 月間10,000リクエスト
        Period: MONTH

  ApiKey:
    Type: AWS::ApiGateway::ApiKey
    Properties:
      Name: customer-api-key
      Enabled: true

  UsagePlanKey:
    Type: AWS::ApiGateway::UsagePlanKey
    Properties:
      KeyId: !Ref ApiKey
      KeyType: API_KEY
      UsagePlanId: !Ref UsagePlan
```

---

## 4. CORS 設定

### 📝 機能の詳細

CORS (Cross-Origin Resource Sharing) は、**異なるドメインからの API アクセスを許可**する仕組みです。

```
【CORS が必要なケース】

フロントエンド (https://example.com)
  │
  │ AJAX リクエスト
  ▼
API (https://api.example.com)

ブラウザがCORSチェック → CORS設定が必要
```

---

### 🔬 技術的原理

**CORS のフロー:**

```
【Preflight リクエスト (OPTIONS)】

ブラウザ
  │
  │ OPTIONS /users
  │ Origin: https://example.com
  ▼
API Gateway
  │
  │ レスポンス:
  │ Access-Control-Allow-Origin: https://example.com
  │ Access-Control-Allow-Methods: GET, POST
  │ Access-Control-Allow-Headers: Content-Type
  ▼
ブラウザ
  │
  │ CORS OK → 実際のリクエスト送信
  ▼
【実際のリクエスト (GET/POST など)】
  GET /users
```

---

### 💻 実装例

**HTTP API での CORS:**

```yaml
Resources:
  HttpApi:
    Type: AWS::Serverless::HttpApi
    Properties:
      CorsConfiguration:
        AllowOrigins:
          - "https://example.com"
          - "https://app.example.com"
        AllowMethods:
          - GET
          - POST
          - PUT
          - DELETE
        AllowHeaders:
          - Content-Type
          - Authorization
          - X-Api-Key
        MaxAge: 300  # Preflight の結果をキャッシュ (秒)
        AllowCredentials: true
```

**Lambda 関数でのCORSレスポンス:**

```javascript
exports.handler = async (event) => {
    return {
        statusCode: 200,
        headers: {
            'Access-Control-Allow-Origin': 'https://example.com',
            'Access-Control-Allow-Headers': 'Content-Type,Authorization',
            'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE',
        },
        body: JSON.stringify({ message: 'Success' }),
    };
};
```

---

## 🎓 まとめ

この章では、API Gateway の主要機能を学びました:

✅ **API の種類**: REST API vs HTTP API vs WebSocket API
✅ **認証・認可**: Lambda Authorizer など
✅ **スロットリング**: レート制限とクォータ管理
✅ **CORS**: クロスオリジンアクセスの設定

---

## 🎯 次のステップ

API Gateway と Lambda の機能を理解したら、実際にAWSへデプロイしましょう！

👉 **[07_AWSへのデプロイ方法](./07_AWSへのデプロイ方法.md)** へ進む

---

## 📚 参考リソース

- [API Gateway 公式ドキュメント](https://docs.aws.amazon.com/apigateway/)
- [Lambda Authorizer](https://docs.aws.amazon.com/apigateway/latest/developerguide/apigateway-use-lambda-authorizer.html)
- [CORS 設定](https://docs.aws.amazon.com/apigateway/latest/developerguide/how-to-cors.html)
