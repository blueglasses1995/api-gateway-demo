# 08. バージョン管理と CI/CD

## 📖 この章で学ぶこと

- Lambda のバージョンとエイリアスの仕組み
- GitHub Actions を使った CI/CD パイプライン
- 自動テスト・デプロイの設定
- 環境分離（dev/staging/production）
- ロールバック戦略

---

## 🔖 Lambda のバージョンとエイリアス

### Lambda バージョンの仕組み

```
┌───────────────────────────────────────┐
│     Lambda 関数のバージョン管理        │
└───────────────────────────────────────┘

$LATEST (編集可能な最新版)
   │
   │ Publish Version
   ▼
Version 1 (イミュータブル)
   │
   │ コード修正 → Publish
   ▼
Version 2 (イミュータブル)
   │
   │ コード修正 → Publish
   ▼
Version 3 (イミュータブル)
```

**特徴:**
- **$LATEST**: 常に最新の編集可能なバージョン
- **Version 1, 2, 3...**: 公開後は変更不可（イミュータブル）

---

### エイリアスの仕組み

**エイリアスは特定のバージョンを指すポインタ**です。

```
┌─────────────────────────────────────────┐
│         エイリアスの使い方               │
└─────────────────────────────────────────┘

Version 1  ←─── dev エイリアス
Version 2  ←─── staging エイリアス
Version 3  ←─── prod エイリアス (現在本番)
Version 4  ←─── (新バージョン、まだ本番ではない)

【デプロイ時】
prod エイリアスを Version 4 に切り替え
→ 即座にトラフィックが Version 4 に流れる
```

**エイリアスのメリット:**
✅ URL を変えずにバージョンを切り替え可能
✅ ロールバックが簡単（エイリアスを戻すだけ）
✅ カナリアデプロイ対応（重み付けトラフィック分割）

---

### カナリアデプロイ with エイリアス

```
┌─────────────────────────────────────────┐
│  prod エイリアス (重み付け分割)         │
│                                         │
│  Version 3: 90% トラフィック             │
│  Version 4: 10% トラフィック (カナリア)  │
└─────────────────────────────────────────┘
        │
        │ 10分後、エラーなければ
        ▼
┌─────────────────────────────────────────┐
│  prod エイリアス                        │
│                                         │
│  Version 4: 100% トラフィック            │
└─────────────────────────────────────────┘
```

**template.yaml での設定:**

```yaml
Resources:
  MyFunction:
    Type: AWS::Serverless::Function
    Properties:
      CodeUri: my-function/
      Handler: index.handler
      Runtime: nodejs18.x
      AutoPublishAlias: prod  # 自動的に prod エイリアスを作成
      DeploymentPreference:
        Type: Canary10Percent10Minutes
```

---

## 🔄 GitHub Actions による CI/CD パイプライン

### パイプラインの全体像

```
┌─────────────────────────────────────────────────────┐
│              CI/CD パイプライン                      │
└─────────────────────────────────────────────────────┘

① git push (feature branch)
      ↓
② GitHub Actions 起動
      ↓
③ 自動テスト実行
      ├→ 失敗 → ❌ デプロイ中止
      └→ 成功 → ✅ 次へ
      ↓
④ sam build
      ↓
⑤ sam deploy (dev 環境)
      ↓
⑥ Pull Request 作成
      ↓
⑦ レビュー・承認
      ↓
⑧ main ブランチへマージ
      ↓
⑨ GitHub Actions 起動
      ↓
⑩ sam deploy (staging 環境)
      ↓
⑪ 統合テスト実行
      ├→ 失敗 → ❌ デプロイ中止
      └→ 成功 → ✅ 次へ
      ↓
⑫ 承認待ち (手動)
      ↓
⑬ sam deploy (production 環境)
      ↓
⑭ Canary デプロイ実行
```

---

### GitHub Actions ワークフローの実装

**.github/workflows/deploy-dev.yml:**

```yaml
name: Deploy to Dev

on:
  push:
    branches:
      - develop

jobs:
  deploy:
    runs-on: ubuntu-latest

    steps:
      - name: Checkout code
        uses: actions/checkout@v3

      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'

      - name: Setup SAM CLI
        uses: aws-actions/setup-sam@v2

      - name: Configure AWS credentials
        uses: aws-actions/configure-aws-credentials@v2
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: ap-northeast-1

      - name: Run tests
        run: |
          cd hello-world
          npm install
          npm test

      - name: Build SAM application
        run: sam build

      - name: Deploy to Dev
        run: |
          sam deploy \
            --config-env dev \
            --no-confirm-changeset \
            --no-fail-on-empty-changeset

      - name: Get API endpoint
        run: |
          aws cloudformation describe-stacks \
            --stack-name my-lambda-api-dev \
            --query 'Stacks[0].Outputs[?OutputKey==`HelloWorldApi`].OutputValue' \
            --output text
```

---

**.github/workflows/deploy-prod.yml:**

```yaml
name: Deploy to Production

on:
  push:
    branches:
      - main

jobs:
  deploy-staging:
    runs-on: ubuntu-latest

    steps:
      - name: Checkout code
        uses: actions/checkout@v3

      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'

      - name: Setup SAM CLI
        uses: aws-actions/setup-sam@v2

      - name: Configure AWS credentials
        uses: aws-actions/configure-aws-credentials@v2
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: ap-northeast-1

      - name: Run tests
        run: |
          cd hello-world
          npm install
          npm test

      - name: Build SAM application
        run: sam build

      - name: Deploy to Staging
        run: |
          sam deploy \
            --config-env staging \
            --no-confirm-changeset \
            --no-fail-on-empty-changeset

      - name: Run integration tests
        run: |
          npm run test:integration

  deploy-production:
    needs: deploy-staging
    runs-on: ubuntu-latest
    environment: production  # GitHub Environment で承認フローを設定

    steps:
      - name: Checkout code
        uses: actions/checkout@v3

      - name: Setup SAM CLI
        uses: aws-actions/setup-sam@v2

      - name: Configure AWS credentials
        uses: aws-actions/configure-aws-credentials@v2
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: ap-northeast-1

      - name: Build SAM application
        run: sam build

      - name: Deploy to Production (Canary)
        run: |
          sam deploy \
            --config-env prod \
            --no-confirm-changeset \
            --no-fail-on-empty-changeset

      - name: Notify Slack
        if: success()
        run: |
          curl -X POST ${{ secrets.SLACK_WEBHOOK_URL }} \
            -H 'Content-Type: application/json' \
            -d '{"text":"🚀 Production deployment successful!"}'
```

---

### GitHub Secrets の設定

**リポジトリの Settings → Secrets and variables → Actions で設定:**

```
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=secret...
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/...
```

---

## 🧪 自動テストの実装

### ユニットテスト

**hello-world/tests/unit/test-handler.test.js:**

```javascript
const { lambdaHandler } = require('../../app');

describe('Unit Tests', () => {
    it('should return 200 status', async () => {
        const event = {
            httpMethod: 'GET',
            path: '/hello',
            queryStringParameters: { name: 'Test' },
        };

        const result = await lambdaHandler(event);

        expect(result.statusCode).toBe(200);
        const body = JSON.parse(result.body);
        expect(body.message).toContain('Test');
    });

    it('should handle errors gracefully', async () => {
        const event = {
            httpMethod: 'POST',
            path: '/users',
            body: '{ invalid json',
        };

        const result = await lambdaHandler(event);

        expect(result.statusCode).toBe(400);
    });
});
```

---

### 統合テスト

**tests/integration/api.test.js:**

```javascript
const axios = require('axios');

const API_URL = process.env.API_URL || 'https://abcd1234.execute-api.ap-northeast-1.amazonaws.com/Staging';

describe('Integration Tests', () => {
    it('GET /hello should return 200', async () => {
        const response = await axios.get(`${API_URL}/hello`);

        expect(response.status).toBe(200);
        expect(response.data).toHaveProperty('message');
    });

    it('POST /users should create user', async () => {
        const response = await axios.post(`${API_URL}/users`, {
            name: 'Integration Test User',
            email: 'test@example.com',
        });

        expect(response.status).toBe(201);
        expect(response.data.user.name).toBe('Integration Test User');
    });

    it('should handle 404 correctly', async () => {
        try {
            await axios.get(`${API_URL}/nonexistent`);
        } catch (error) {
            expect(error.response.status).toBe(404);
        }
    });
});
```

**package.json:**

```json
{
  "scripts": {
    "test": "jest tests/unit",
    "test:integration": "jest tests/integration"
  }
}
```

---

## 🔐 環境ごとのシークレット管理

### AWS Systems Manager Parameter Store の活用

```bash
# 開発環境の DB パスワード
aws ssm put-parameter \
  --name "/my-app/dev/db-password" \
  --value "dev-password" \
  --type SecureString

# 本番環境の DB パスワード
aws ssm put-parameter \
  --name "/my-app/prod/db-password" \
  --value "prod-password-very-secure" \
  --type SecureString
```

**Lambda 関数での取得:**

```javascript
const { SSMClient, GetParameterCommand } = require('@aws-sdk/client-ssm');

const client = new SSMClient({ region: 'ap-northeast-1' });
let cachedPassword = null;

async function getDbPassword() {
    if (cachedPassword) {
        return cachedPassword;
    }

    const stage = process.env.STAGE || 'dev';
    const command = new GetParameterCommand({
        Name: `/my-app/${stage}/db-password`,
        WithDecryption: true,
    });

    const response = await client.send(command);
    cachedPassword = response.Parameter.Value;

    return cachedPassword;
}
```

---

## 🎓 まとめ

この章では、バージョン管理と CI/CD について学びました:

✅ **Lambda バージョンとエイリアス**: イミュータブルなバージョン管理
✅ **GitHub Actions**: 自動テスト・デプロイ
✅ **環境分離**: dev/staging/production
✅ **自動テスト**: ユニットテスト・統合テスト
✅ **シークレット管理**: Systems Manager Parameter Store

---

## 🎯 次のステップ

最後に、Lambda 以外のバックエンド統合パターンを学びましょう！

👉 **[09_Lambda以外のバックエンド統合](./09_Lambda以外のバックエンド統合.md)** へ進む

---

## 📚 参考リソース

- [Lambda バージョンとエイリアス](https://docs.aws.amazon.com/lambda/latest/dg/configuration-versions.html)
- [GitHub Actions 公式ドキュメント](https://docs.github.com/en/actions)
- [AWS SAM と CI/CD](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/serverless-deploying.html)
