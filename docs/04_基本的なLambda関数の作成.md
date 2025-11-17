# 04. 基本的な Lambda 関数の作成

## 📖 この章で学ぶこと

- 初めての Lambda 関数の作成（ハンズオン）
- さまざまなパターンの Lambda 関数
- リクエストパラメータの扱い方
- エラーハンドリング
- ローカルテストとデバッグ
- 環境変数の活用

---

## 🚀 ハンズオン1: Hello World API

### ステップ1: プロジェクトの作成

```bash
# プロジェクトディレクトリの作成
mkdir lambda-hands-on
cd lambda-hands-on

# SAM プロジェクトの初期化
sam init --runtime nodejs18.x --name hello-api --app-template hello-world

cd hello-api
```

### ステップ2: コードの確認と理解

**hello-world/app.js:**

```javascript
/**
 * Lambda ハンドラー関数
 * @param {Object} event - API Gateway からのイベントオブジェクト
 * @param {Object} context - Lambda 実行環境の情報
 */
exports.lambdaHandler = async (event, context) => {
    try {
        return {
            statusCode: 200,
            body: JSON.stringify({
                message: 'hello world',
            }),
        };
    } catch (err) {
        console.log(err);
        return {
            statusCode: 500,
            body: JSON.stringify({
                message: 'some error happened',
            }),
        };
    }
};
```

**重要なポイント:**

1. **async 関数**: Lambda は Promise をサポート（推奨）
2. **event**: リクエスト情報が含まれる
3. **context**: 実行環境の情報（requestId など）
4. **return**: 必ず以下の形式で返す
   - `statusCode`: HTTP ステータスコード
   - `body`: JSON 文字列（オブジェクトではなく文字列！）

---

### ステップ3: ローカルでテスト

```bash
# ビルド
sam build

# API を起動
sam local start-api
```

**別のターミナルでテスト:**

```bash
curl http://localhost:3000/hello
```

**期待されるレスポンス:**
```json
{
  "message": "hello world"
}
```

---

## 🧪 ハンズオン2: クエリパラメータを扱う

### クエリパラメータの取得

**hello-world/app.js を編集:**

```javascript
exports.lambdaHandler = async (event, context) => {
    // クエリパラメータの取得
    const name = event.queryStringParameters?.name || 'World';
    const age = event.queryStringParameters?.age;

    // レスポンスメッセージの構築
    let message = `Hello, ${name}!`;
    if (age) {
        message += ` You are ${age} years old.`;
    }

    return {
        statusCode: 200,
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            message: message,
            timestamp: new Date().toISOString(),
            requestId: context.requestId, // Lambda のリクエストID
        }),
    };
};
```

**再ビルド・テスト:**

```bash
sam build

# テスト1: パラメータなし
curl http://localhost:3000/hello

# テスト2: name パラメータのみ
curl "http://localhost:3000/hello?name=Lambda"

# テスト3: name と age パラメータ
curl "http://localhost:3000/hello?name=Lambda&age=10"
```

**レスポンス例:**
```json
{
  "message": "Hello, Lambda! You are 10 years old.",
  "timestamp": "2025-11-17T12:00:00.123Z",
  "requestId": "abc-123-def-456"
}
```

---

## 🛣️ ハンズオン3: パスパラメータを扱う

### パスパラメータの設定

**template.yaml を編集:**

```yaml
Resources:
  HelloWorldFunction:
    Type: AWS::Serverless::Function
    Properties:
      CodeUri: hello-world/
      Handler: app.lambdaHandler
      Runtime: nodejs18.x
      Events:
        HelloWorld:
          Type: Api
          Properties:
            Path: /hello
            Method: get
        # パスパラメータ付きのエンドポイントを追加
        UserDetail:
          Type: Api
          Properties:
            Path: /users/{userId}  # パスパラメータ
            Method: get
```

**hello-world/app.js を編集:**

```javascript
exports.lambdaHandler = async (event, context) => {
    // パスパラメータの取得
    const userId = event.pathParameters?.userId;

    if (userId) {
        // ユーザーIDが指定された場合
        return {
            statusCode: 200,
            body: JSON.stringify({
                message: 'User details',
                userId: userId,
                name: 'John Doe', // 本来はDBから取得
                email: `user${userId}@example.com`,
            }),
        };
    }

    // クエリパラメータの処理（既存のコード）
    const name = event.queryStringParameters?.name || 'World';
    return {
        statusCode: 200,
        body: JSON.stringify({
            message: `Hello, ${name}!`,
        }),
    };
};
```

**テスト:**

```bash
sam build
sam local start-api

# パスパラメータのテスト
curl http://localhost:3000/users/123
```

**レスポンス:**
```json
{
  "message": "User details",
  "userId": "123",
  "name": "John Doe",
  "email": "user123@example.com"
}
```

---

## 📮 ハンズオン4: POST リクエスト（JSON ボディの処理）

### POST エンドポイントの追加

**template.yaml に追加:**

```yaml
Resources:
  HelloWorldFunction:
    Type: AWS::Serverless::Function
    Properties:
      CodeUri: hello-world/
      Handler: app.lambdaHandler
      Runtime: nodejs18.x
      Events:
        # 既存のエンドポイント...
        CreateUser:
          Type: Api
          Properties:
            Path: /users
            Method: post  # POST メソッド
```

**hello-world/app.js を編集:**

```javascript
exports.lambdaHandler = async (event, context) => {
    const method = event.httpMethod;
    const path = event.path;

    // POST /users の処理
    if (method === 'POST' && path === '/users') {
        try {
            // リクエストボディの取得と解析
            const body = JSON.parse(event.body);

            // バリデーション
            if (!body.name || !body.email) {
                return {
                    statusCode: 400,
                    body: JSON.stringify({
                        error: 'name and email are required',
                    }),
                };
            }

            // ユーザー作成処理（本来はDBに保存）
            const newUser = {
                id: Math.random().toString(36).substring(7), // ランダムID生成
                name: body.name,
                email: body.email,
                createdAt: new Date().toISOString(),
            };

            return {
                statusCode: 201, // Created
                body: JSON.stringify({
                    message: 'User created successfully',
                    user: newUser,
                }),
            };
        } catch (err) {
            console.error('Error parsing request body:', err);
            return {
                statusCode: 400,
                body: JSON.stringify({
                    error: 'Invalid JSON',
                }),
            };
        }
    }

    // GET /users/{userId} の処理
    if (method === 'GET' && event.pathParameters?.userId) {
        const userId = event.pathParameters.userId;
        return {
            statusCode: 200,
            body: JSON.stringify({
                message: 'User details',
                userId: userId,
                name: 'John Doe',
                email: `user${userId}@example.com`,
            }),
        };
    }

    // GET /hello の処理
    const name = event.queryStringParameters?.name || 'World';
    return {
        statusCode: 200,
        body: JSON.stringify({
            message: `Hello, ${name}!`,
        }),
    };
};
```

**テスト:**

```bash
sam build
sam local start-api

# POST リクエストのテスト
curl -X POST http://localhost:3000/users \
  -H "Content-Type: application/json" \
  -d '{"name": "Alice", "email": "alice@example.com"}'
```

**レスポンス:**
```json
{
  "message": "User created successfully",
  "user": {
    "id": "a7x3k9",
    "name": "Alice",
    "email": "alice@example.com",
    "createdAt": "2025-11-17T12:30:00.123Z"
  }
}
```

---

## 🔧 ハンズオン5: 環境変数の活用

### 環境変数の設定

**template.yaml を編集:**

```yaml
Resources:
  HelloWorldFunction:
    Type: AWS::Serverless::Function
    Properties:
      CodeUri: hello-world/
      Handler: app.lambdaHandler
      Runtime: nodejs18.x
      Environment:
        Variables:
          TABLE_NAME: users-table
          API_VERSION: v1
          DEBUG: true
      Events:
        # ...
```

**hello-world/app.js で使用:**

```javascript
// 環境変数の取得
const TABLE_NAME = process.env.TABLE_NAME;
const API_VERSION = process.env.API_VERSION;
const DEBUG = process.env.DEBUG === 'true';

exports.lambdaHandler = async (event, context) => {
    if (DEBUG) {
        console.log('Event:', JSON.stringify(event, null, 2));
        console.log('Environment:', {
            TABLE_NAME,
            API_VERSION,
        });
    }

    const method = event.httpMethod;

    if (method === 'POST' && event.path === '/users') {
        const body = JSON.parse(event.body);

        // 環境変数を使った処理
        console.log(`Saving user to ${TABLE_NAME}...`);

        const newUser = {
            id: Math.random().toString(36).substring(7),
            name: body.name,
            email: body.email,
            createdAt: new Date().toISOString(),
        };

        return {
            statusCode: 201,
            body: JSON.stringify({
                message: 'User created successfully',
                user: newUser,
                apiVersion: API_VERSION, // 環境変数をレスポンスに含める
            }),
        };
    }

    return {
        statusCode: 200,
        body: JSON.stringify({
            message: 'Hello World',
        }),
    };
};
```

**ローカルで環境変数を上書きする方法:**

**env.json を作成:**

```json
{
  "HelloWorldFunction": {
    "TABLE_NAME": "users-local",
    "API_VERSION": "v1-dev",
    "DEBUG": "true"
  }
}
```

**起動:**

```bash
sam build
sam local start-api --env-vars env.json
```

---

## ❌ ハンズオン6: エラーハンドリング

### 適切なエラーハンドリングの実装

```javascript
/**
 * カスタムエラークラス
 */
class ValidationError extends Error {
    constructor(message) {
        super(message);
        this.name = 'ValidationError';
        this.statusCode = 400;
    }
}

class NotFoundError extends Error {
    constructor(message) {
        super(message);
        this.name = 'NotFoundError';
        this.statusCode = 404;
    }
}

/**
 * エラーレスポンスを生成
 */
function errorResponse(error) {
    console.error('Error:', error);

    const statusCode = error.statusCode || 500;
    const message = error.message || 'Internal Server Error';

    return {
        statusCode,
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            error: message,
            type: error.name,
        }),
    };
}

/**
 * ユーザーバリデーション
 */
function validateUser(body) {
    if (!body.name) {
        throw new ValidationError('name is required');
    }
    if (!body.email) {
        throw new ValidationError('email is required');
    }

    // メールアドレスの形式チェック
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(body.email)) {
        throw new ValidationError('Invalid email format');
    }
}

/**
 * Lambda ハンドラー
 */
exports.lambdaHandler = async (event, context) => {
    try {
        const method = event.httpMethod;
        const path = event.path;

        // POST /users
        if (method === 'POST' && path === '/users') {
            let body;
            try {
                body = JSON.parse(event.body);
            } catch (err) {
                throw new ValidationError('Invalid JSON format');
            }

            // バリデーション
            validateUser(body);

            // ユーザー作成
            const newUser = {
                id: Math.random().toString(36).substring(7),
                name: body.name,
                email: body.email,
                createdAt: new Date().toISOString(),
            };

            return {
                statusCode: 201,
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    message: 'User created successfully',
                    user: newUser,
                }),
            };
        }

        // GET /users/{userId}
        if (method === 'GET' && event.pathParameters?.userId) {
            const userId = event.pathParameters.userId;

            // 実際にはDBから取得
            // ここではダミーデータ
            if (userId === '999') {
                throw new NotFoundError(`User ${userId} not found`);
            }

            return {
                statusCode: 200,
                body: JSON.stringify({
                    userId,
                    name: 'John Doe',
                    email: `user${userId}@example.com`,
                }),
            };
        }

        // 該当するエンドポイントがない場合
        return {
            statusCode: 404,
            body: JSON.stringify({
                error: 'Not Found',
            }),
        };

    } catch (error) {
        return errorResponse(error);
    }
};
```

**テスト:**

```bash
# バリデーションエラーのテスト
curl -X POST http://localhost:3000/users \
  -H "Content-Type: application/json" \
  -d '{"name": "Alice"}'

# レスポンス:
# {
#   "error": "email is required",
#   "type": "ValidationError"
# }

# 無効なメール形式
curl -X POST http://localhost:3000/users \
  -H "Content-Type: application/json" \
  -d '{"name": "Alice", "email": "invalid-email"}'

# 存在しないユーザー
curl http://localhost:3000/users/999

# レスポンス:
# {
#   "error": "User 999 not found",
#   "type": "NotFoundError"
# }
```

---

## 🐛 デバッグとログ出力

### CloudWatch Logs へのログ出力

```javascript
exports.lambdaHandler = async (event, context) => {
    // ログレベル別の出力
    console.log('INFO: Request received');  // 通常のログ
    console.warn('WARN: Something unusual'); // 警告
    console.error('ERROR: Something wrong'); // エラー

    // 構造化ログ（JSON形式）
    console.log(JSON.stringify({
        level: 'INFO',
        message: 'User created',
        userId: '123',
        timestamp: new Date().toISOString(),
    }));

    // イベント情報のログ（デバッグ用）
    console.log('Event:', JSON.stringify(event, null, 2));

    // リクエスト情報の抽出
    const requestInfo = {
        method: event.httpMethod,
        path: event.path,
        sourceIp: event.requestContext.identity.sourceIp,
        userAgent: event.requestContext.identity.userAgent,
    };
    console.log('Request Info:', JSON.stringify(requestInfo));

    // ...
};
```

**ローカルでのログ確認:**

```bash
sam local start-api

# ログがターミナルに出力される
```

**AWS でのログ確認:**

```bash
# デプロイ後、CloudWatch Logs を確認
sam logs --name HelloWorldFunction --tail
```

---

## 📊 パフォーマンス測定

### 実行時間の測定

```javascript
exports.lambdaHandler = async (event, context) => {
    const startTime = Date.now();

    try {
        // 重い処理の例
        const result = await performHeavyTask();

        const duration = Date.now() - startTime;

        console.log(JSON.stringify({
            level: 'PERFORMANCE',
            message: 'Heavy task completed',
            durationMs: duration,
        }));

        return {
            statusCode: 200,
            body: JSON.stringify({
                result,
                performanceMetrics: {
                    durationMs: duration,
                },
            }),
        };
    } catch (error) {
        const duration = Date.now() - startTime;
        console.error('Error after', duration, 'ms:', error);
        throw error;
    }
};

async function performHeavyTask() {
    // シミュレーション: 100msかかる処理
    await new Promise(resolve => setTimeout(resolve, 100));
    return { data: 'result' };
}
```

---

## 🧪 単体テストの作成

### Jest を使った単体テスト

**package.json に追加:**

```json
{
  "scripts": {
    "test": "jest"
  },
  "devDependencies": {
    "jest": "^29.0.0"
  }
}
```

**tests/unit/test-handler.js:**

```javascript
const { lambdaHandler } = require('../../app');

describe('Lambda Handler Tests', () => {
    it('should return hello world message', async () => {
        const event = {
            httpMethod: 'GET',
            path: '/hello',
            queryStringParameters: null,
        };

        const result = await lambdaHandler(event);

        expect(result.statusCode).toBe(200);
        const body = JSON.parse(result.body);
        expect(body.message).toContain('Hello');
    });

    it('should create user with valid data', async () => {
        const event = {
            httpMethod: 'POST',
            path: '/users',
            body: JSON.stringify({
                name: 'Alice',
                email: 'alice@example.com',
            }),
        };

        const result = await lambdaHandler(event);

        expect(result.statusCode).toBe(201);
        const body = JSON.parse(result.body);
        expect(body.user.name).toBe('Alice');
        expect(body.user.email).toBe('alice@example.com');
    });

    it('should return 400 for missing email', async () => {
        const event = {
            httpMethod: 'POST',
            path: '/users',
            body: JSON.stringify({
                name: 'Alice',
            }),
        };

        const result = await lambdaHandler(event);

        expect(result.statusCode).toBe(400);
        const body = JSON.parse(result.body);
        expect(body.error).toContain('email');
    });
});
```

**テスト実行:**

```bash
npm install
npm test
```

---

## 🎓 まとめ

この章では、基本的な Lambda 関数の作成方法を学びました。

**学んだこと:**
✅ Hello World API の作成
✅ クエリパラメータ・パスパラメータの扱い
✅ POST リクエストの処理
✅ 環境変数の活用
✅ エラーハンドリング
✅ ログ出力とデバッグ
✅ 単体テストの作成

**次のステップ:**
より高度な Lambda の機能を学びましょう！

👉 **[05_Lambdaの主要機能詳細](./05_Lambdaの主要機能詳細.md)** へ進む

---

## 📚 参考リソース

- [AWS Lambda ハンドラー](https://docs.aws.amazon.com/lambda/latest/dg/nodejs-handler.html)
- [API Gateway イベント形式](https://docs.aws.amazon.com/lambda/latest/dg/services-apigateway.html)
- [Lambda のベストプラクティス](https://docs.aws.amazon.com/lambda/latest/dg/best-practices.html)
