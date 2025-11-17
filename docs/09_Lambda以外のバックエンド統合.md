# 09. Lambda 以外のバックエンド統合

## 📖 この章で学ぶこと

API Gateway は Lambda 以外のバックエンドとも統合できます:
- DynamoDB との直接統合
- S3 との統合
- HTTP エンドポイント (既存 API) への統合
- SQS/SNS との統合
- Step Functions との統合

各パターンについて、メリット・デメリット・ユースケースを解説します。

---

## 1. DynamoDB 直接統合

### 📝 概要

**Lambda を経由せずに、API Gateway から DynamoDB に直接アクセス**できます。

```
【Lambda 経由の場合】
クライアント
  → API Gateway
  → Lambda (DynamoDB SDK で操作)
  → DynamoDB
  → Lambda
  → API Gateway
  → クライアント

レイテンシ: 50-200ms
コスト: API Gateway + Lambda + DynamoDB


【直接統合の場合】
クライアント
  → API Gateway (マッピングテンプレートで変換)
  → DynamoDB
  → API Gateway (レスポンス変換)
  → クライアント

レイテンシ: 20-100ms
コスト: API Gateway + DynamoDB (Lambda が不要!)
```

---

### ✅ メリット

1. **Lambda が不要** → コスト削減、レイテンシ削減
2. **シンプルなCRUD操作に最適**
3. **Lambda のコールドスタート回避**

---

### ❌ デメリット

1. **複雑なロジックは実装できない**
2. **マッピングテンプレート (VTL) の学習が必要**
3. **デバッグが難しい**

---

### 🎯 ユースケース

| ユースケース | 推奨 |
|-------------|------|
| **シンプルな GET/PUT/DELETE** | ✅ 直接統合 |
| **複雑なビジネスロジック** | ❌ Lambda を使う |
| **データ変換が必要** | ❌ Lambda を使う |

---

### 🔬 技術的原理

**マッピングテンプレート (VTL) の仕組み:**

```
クライアント
  │
  │ GET /users/123
  ▼
API Gateway
  │
  │ マッピングテンプレート（リクエスト変換）
  │ ┌──────────────────────────────────┐
  │ │ {                                │
  │ │   "TableName": "Users",          │
  │ │   "Key": {                       │
  │ │     "userId": {                  │
  │ │       "S": "$input.params('id')" │
  │ │     }                            │
  │ │   }                              │
  │ │ }                                │
  │ └──────────────────────────────────┘
  ▼
DynamoDB GetItem
  │
  │ レスポンス
  ▼
API Gateway
  │
  │ マッピングテンプレート（レスポンス変換）
  │ ┌──────────────────────────────────┐
  │ │ {                                │
  │ │   "userId": "$item.userId.S",    │
  │ │   "name": "$item.name.S",        │
  │ │   "email": "$item.email.S"       │
  │ │ }                                │
  │ └──────────────────────────────────┘
  ▼
クライアント
```

---

### 💻 実装例

**template.yaml:**

```yaml
Resources:
  UsersTable:
    Type: AWS::DynamoDB::Table
    Properties:
      TableName: Users
      AttributeDefinitions:
        - AttributeName: userId
          AttributeType: S
      KeySchema:
        - AttributeName: userId
          KeyType: HASH
      BillingMode: PAY_PER_REQUEST

  ApiGatewayRole:
    Type: AWS::IAM::Role
    Properties:
      AssumeRolePolicyDocument:
        Version: '2012-10-17'
        Statement:
          - Effect: Allow
            Principal:
              Service: apigateway.amazonaws.com
            Action: sts:AssumeRole
      Policies:
        - PolicyName: DynamoDBAccess
          PolicyDocument:
            Version: '2012-10-17'
            Statement:
              - Effect: Allow
                Action:
                  - dynamodb:GetItem
                  - dynamodb:PutItem
                  - dynamodb:DeleteItem
                Resource: !GetAtt UsersTable.Arn

  MyApi:
    Type: AWS::Serverless::Api
    Properties:
      StageName: prod
      DefinitionBody:
        openapi: 3.0.0
        paths:
          /users/{userId}:
            get:
              x-amazon-apigateway-integration:
                type: aws
                httpMethod: POST
                uri: !Sub arn:aws:apigateway:${AWS::Region}:dynamodb:action/GetItem
                credentials: !GetAtt ApiGatewayRole.Arn
                requestTemplates:
                  application/json: |
                    {
                      "TableName": "Users",
                      "Key": {
                        "userId": {
                          "S": "$input.params('userId')"
                        }
                      }
                    }
                responses:
                  default:
                    statusCode: 200
                    responseTemplates:
                      application/json: |
                        #set($item = $input.path('$.Item'))
                        {
                          "userId": "$item.userId.S",
                          "name": "$item.name.S",
                          "email": "$item.email.S"
                        }
```

**テスト:**

```bash
# ユーザーを追加（AWS CLI で）
aws dynamodb put-item \
  --table-name Users \
  --item '{"userId": {"S": "123"}, "name": {"S": "Alice"}, "email": {"S": "alice@example.com"}}'

# API Gateway 経由で取得
curl https://abcd1234.execute-api.ap-northeast-1.amazonaws.com/prod/users/123

# レスポンス:
# {"userId":"123","name":"Alice","email":"alice@example.com"}
```

---

## 2. S3 統合

### 📝 概要

**API Gateway から S3 に直接アクセス**して、ファイルのアップロード・ダウンロードができます。

```
【S3 直接統合】
クライアント
  │
  │ GET /files/document.pdf
  ▼
API Gateway
  │
  │ S3 GetObject
  ▼
S3 バケット
  │
  │ ファイル返却
  ▼
API Gateway
  │
  ▼
クライアント (PDF をダウンロード)
```

---

### ✅ メリット

1. **Lambda が不要** → コスト削減
2. **大きなファイルの処理**に適している
3. **S3 の署名付きURLより柔軟な認証**

---

### ❌ デメリット

1. **API Gateway のペイロード制限** (10MB)
2. **複雑な処理には不向き**

---

### 🎯 ユースケース

| ユースケース | 推奨 |
|-------------|------|
| **静的ファイル配信** | ✅ S3 統合 |
| **小さいファイルのアップロード** | ✅ S3 統合 |
| **大きいファイル (>10MB)** | ❌ 署名付きURL推奨 |
| **画像変換が必要** | ❌ Lambda を使う |

---

### 💻 実装例

**template.yaml:**

```yaml
Resources:
  FilesBucket:
    Type: AWS::S3::Bucket
    Properties:
      BucketName: my-files-bucket

  S3AccessRole:
    Type: AWS::IAM::Role
    Properties:
      AssumeRolePolicyDocument:
        Version: '2012-10-17'
        Statement:
          - Effect: Allow
            Principal:
              Service: apigateway.amazonaws.com
            Action: sts:AssumeRole
      Policies:
        - PolicyName: S3Access
          PolicyDocument:
            Version: '2012-10-17'
            Statement:
              - Effect: Allow
                Action:
                  - s3:GetObject
                  - s3:PutObject
                Resource: !Sub ${FilesBucket.Arn}/*

  MyApi:
    Type: AWS::Serverless::Api
    Properties:
      StageName: prod
      DefinitionBody:
        openapi: 3.0.0
        paths:
          /files/{fileName}:
            get:
              x-amazon-apigateway-integration:
                type: aws
                httpMethod: GET
                uri: !Sub arn:aws:apigateway:${AWS::Region}:s3:path/${FilesBucket}/{fileName}
                credentials: !GetAtt S3AccessRole.Arn
                requestParameters:
                  integration.request.path.fileName: method.request.path.fileName
                responses:
                  default:
                    statusCode: 200
```

---

## 3. HTTP エンドポイント統合 (HTTP Proxy)

### 📝 概要

**既存の HTTP API を API Gateway 経由で公開**できます。

```
【HTTP Proxy 統合】
クライアント
  │
  │ GET /weather?city=Tokyo
  ▼
API Gateway
  │
  │ 認証・レート制限・ログ記録
  ▼
既存の外部 API
  (https://api.weatherapi.com/v1/current.json?q=Tokyo)
  │
  │ レスポンス
  ▼
API Gateway
  │
  ▼
クライアント
```

---

### ✅ メリット

1. **既存のAPIを活用**できる
2. **API Gateway の認証・スロットリング**を追加
3. **複数のバックエンドを統一的に管理**

---

### ❌ デメリット

1. **外部APIの可用性に依存**
2. **レスポンス変換が必要な場合は複雑**

---

### 🎯 ユースケース

| ユースケース | 推奨 |
|-------------|------|
| **既存のマイクロサービスを統合** | ✅ HTTP Proxy |
| **サードパーティAPI の統合** | ✅ HTTP Proxy |
| **複雑な変換が必要** | ❌ Lambda を使う |

---

### 💻 実装例

**template.yaml:**

```yaml
Resources:
  MyApi:
    Type: AWS::Serverless::Api
    Properties:
      StageName: prod
      DefinitionBody:
        openapi: 3.0.0
        paths:
          /weather:
            get:
              x-amazon-apigateway-integration:
                type: http_proxy
                httpMethod: GET
                uri: https://api.weatherapi.com/v1/current.json
                requestParameters:
                  integration.request.querystring.q: method.request.querystring.city
                  integration.request.querystring.key: "'YOUR_API_KEY'"
                responses:
                  default:
                    statusCode: 200
```

**テスト:**

```bash
curl "https://abcd1234.execute-api.ap-northeast-1.amazonaws.com/prod/weather?city=Tokyo"

# レスポンス: 外部APIからの天気データ
```

---

## 4. SQS 統合

### 📝 概要

**API Gateway から SQS にメッセージを直接送信**できます。

```
【SQS 統合】
クライアント
  │
  │ POST /orders (注文データ)
  ▼
API Gateway
  │
  │ SQS SendMessage
  ▼
SQS キュー
  │
  │ 非同期処理
  ▼
Lambda (バックグラウンド処理)
```

---

### ✅ メリット

1. **非同期処理を簡単に実装**
2. **API のレスポンスが速い** (キューに入れるだけ)
3. **処理の失敗時のリトライが自動**

---

### 💻 実装例

**template.yaml:**

```yaml
Resources:
  OrdersQueue:
    Type: AWS::SQS::Queue
    Properties:
      QueueName: orders-queue

  SQSAccessRole:
    Type: AWS::IAM::Role
    Properties:
      AssumeRolePolicyDocument:
        Version: '2012-10-17'
        Statement:
          - Effect: Allow
            Principal:
              Service: apigateway.amazonaws.com
            Action: sts:AssumeRole
      Policies:
        - PolicyName: SQSAccess
          PolicyDocument:
            Version: '2012-10-17'
            Statement:
              - Effect: Allow
                Action:
                  - sqs:SendMessage
                Resource: !GetAtt OrdersQueue.Arn

  MyApi:
    Type: AWS::Serverless::Api
    Properties:
      StageName: prod
      DefinitionBody:
        openapi: 3.0.0
        paths:
          /orders:
            post:
              x-amazon-apigateway-integration:
                type: aws
                httpMethod: POST
                uri: !Sub arn:aws:apigateway:${AWS::Region}:sqs:path/${AWS::AccountId}/${OrdersQueue.QueueName}
                credentials: !GetAtt SQSAccessRole.Arn
                requestParameters:
                  integration.request.header.Content-Type: "'application/x-www-form-urlencoded'"
                requestTemplates:
                  application/json: |
                    Action=SendMessage&MessageBody=$input.body
                responses:
                  default:
                    statusCode: 200
                    responseTemplates:
                      application/json: |
                        {"message": "Order received and queued"}

  OrderProcessorFunction:
    Type: AWS::Serverless::Function
    Properties:
      CodeUri: order-processor/
      Handler: index.handler
      Runtime: nodejs18.x
      Events:
        SQSEvent:
          Type: SQS
          Properties:
            Queue: !GetAtt OrdersQueue.Arn
            BatchSize: 10
```

---

## 5. Step Functions 統合

### 📝 概要

**API Gateway から Step Functions のワークフローを起動**できます。

```
【Step Functions 統合】
クライアント
  │
  │ POST /workflows
  ▼
API Gateway
  │
  │ StartExecution
  ▼
Step Functions
  │
  ├→ Lambda A (データ検証)
  ├→ Lambda B (処理)
  └→ Lambda C (通知)
```

---

### ✅ メリット

1. **複雑なワークフローを簡単に管理**
2. **長時間処理対応** (最大1年)
3. **可視化・監視が容易**

---

### 💻 実装例

**template.yaml:**

```yaml
Resources:
  MyStateMachine:
    Type: AWS::Serverless::StateMachine
    Properties:
      DefinitionUri: statemachine/workflow.asl.json
      Role: !GetAtt StateMachineRole.Arn

  MyApi:
    Type: AWS::Serverless::Api
    Properties:
      StageName: prod
      DefinitionBody:
        openapi: 3.0.0
        paths:
          /workflows:
            post:
              x-amazon-apigateway-integration:
                type: aws
                httpMethod: POST
                uri: !Sub arn:aws:apigateway:${AWS::Region}:states:action/StartExecution
                credentials: !GetAtt ApiGatewayRole.Arn
                requestTemplates:
                  application/json: |
                    {
                      "stateMachineArn": "${MyStateMachine}",
                      "input": "$util.escapeJavaScript($input.json('$'))"
                    }
                responses:
                  default:
                    statusCode: 200
```

---

## 🎓 まとめ

この章では、Lambda 以外のバックエンド統合を学びました:

✅ **DynamoDB 直接統合**: シンプルなCRUD操作に最適
✅ **S3 統合**: ファイル配信・アップロード
✅ **HTTP Proxy**: 既存APIの統合
✅ **SQS 統合**: 非同期処理キュー
✅ **Step Functions 統合**: 複雑なワークフロー

**選択基準:**

| バックエンド | 推奨ケース |
|-------------|-----------|
| **Lambda** | ビジネスロジックがある場合 |
| **DynamoDB** | シンプルなCRUD操作 |
| **S3** | ファイル配信 |
| **HTTP** | 既存API統合 |
| **SQS** | 非同期処理 |
| **Step Functions** | 長時間・複雑なワークフロー |

---

## 🎉 ハンズオン教材の完了

これで全9章のハンズオン教材が完成しました！

**学んだこと:**
- Lambda と API Gateway の基礎から応用まで
- ローカル開発環境の構築
- AWSへのデプロイとCI/CD
- バージョン管理とロールバック
- 様々なバックエンド統合パターン

次は実際のプロジェクトで実践してみましょう！

---

## 📚 参考リソース

- [API Gateway AWS サービス統合](https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-api-integration-types.html)
- [DynamoDB 直接統合の例](https://docs.aws.amazon.com/apigateway/latest/developerguide/integrating-api-with-aws-services-dynamodb.html)
- [Step Functions 統合](https://docs.aws.amazon.com/step-functions/latest/dg/tutorial-api-gateway.html)
