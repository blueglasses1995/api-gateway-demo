# 05. Lambda の主要機能詳細

## 📖 この章で学ぶこと

各機能について、以下の観点で詳しく解説します:
- **機能の詳細**: 何ができるのか
- **メリット**: なぜ使うべきか
- **デメリット**: 注意点・制約
- **ユースケース**: どんな場面で使うか
- **目的**: 何を解決するのか
- **技術的原理**: どう動作するのか（図解付き）

---

## 1. Lambda レイヤー (Lambda Layers)

### 📝 機能の詳細

Lambda レイヤーは、**共通のコード・ライブラリ・依存関係を複数の Lambda 関数で再利用**できる仕組みです。

```
【レイヤーなしの場合】
┌───────────────────┐  ┌───────────────────┐  ┌───────────────────┐
│ Lambda関数 A      │  │ Lambda関数 B      │  │ Lambda関数 C      │
│                   │  │                   │  │                   │
│ ・ユーザーコード  │  │ ・ユーザーコード  │  │ ・ユーザーコード  │
│ ・AWS SDK         │  │ ・AWS SDK         │  │ ・AWS SDK         │
│ ・lodash          │  │ ・lodash          │  │ ・lodash          │
│ ・moment          │  │ ・moment          │  │ ・moment          │
│                   │  │                   │  │                   │
│ サイズ: 10MB      │  │ サイズ: 10MB      │  │ サイズ: 10MB      │
└───────────────────┘  └───────────────────┘  └───────────────────┘

合計デプロイサイズ: 30MB
同じライブラリが重複している！


【レイヤーありの場合】
┌─────────────────────────────────────────────────────┐
│           Lambda レイヤー (共通ライブラリ)            │
│           ・AWS SDK                                 │
│           ・lodash                                  │
│           ・moment                                  │
│           サイズ: 8MB (1回だけデプロイ)              │
└─────────────────────────────────────────────────────┘
              ▲               ▲               ▲
              │               │               │
┌─────────────┐  ┌─────────────┐  ┌─────────────┐
│ Lambda A    │  │ Lambda B    │  │ Lambda C    │
│ ユーザー    │  │ ユーザー    │  │ ユーザー    │
│ コードのみ  │  │ コードのみ  │  │ コードのみ  │
│ 2MB         │  │ 2MB         │  │ 2MB         │
└─────────────┘  └─────────────┘  └─────────────┘

合計デプロイサイズ: 8MB + 2MB × 3 = 14MB
```

---

### ✅ メリット

1. **デプロイサイズの削減**
   - 共通ライブラリを1回だけアップロード
   - 各 Lambda 関数のサイズが小さくなる → デプロイが高速

2. **コードの再利用**
   - 同じライブラリを複数の関数で共有
   - ライブラリのバージョン管理が一元化

3. **デプロイ時間の短縮**
   - 関数本体のコードだけ更新すればOK
   - レイヤーは変更不要

4. **Lambda の50MB制限を回避**
   - 関数本体とレイヤーの合計で 250MB まで利用可能

---

### ❌ デメリット

1. **レイヤーのバージョン管理が必要**
   - レイヤーを更新すると、全ての関数に影響する
   - 慎重なバージョン管理が必要

2. **コールドスタートへの影響**
   - レイヤーが大きいと、ロード時間が増える

3. **レイヤー数の制限**
   - 1つの Lambda 関数に最大5つのレイヤー

4. **デバッグが難しくなる**
   - レイヤーのコードがローカルにないため

---

### 🎯 ユースケース

| ユースケース | 説明 |
|-------------|------|
| **共通ライブラリ** | AWS SDK, axios, lodash など複数の関数で使うライブラリ |
| **カスタムランタイム** | PHP, Rust など公式サポートされていない言語の実行環境 |
| **設定ファイル** | 共通の設定ファイル、証明書など |
| **モニタリング・ログライブラリ** | Datadog, New Relic などのエージェント |

---

### 🎨 目的

- **開発効率の向上**: 共通コードの一元管理
- **デプロイ時間の短縮**: 差分デプロイの実現
- **コスト削減**: ストレージコストの削減

---

### 🔬 技術的原理

**Lambda 実行時のレイヤーの配置:**

```
Lambda 実行環境のファイルシステム

/opt/                         ← レイヤーがここに展開される
├── nodejs/                   ← Node.js レイヤー
│   └── node_modules/
│       ├── aws-sdk/
│       ├── lodash/
│       └── moment/
├── python/                   ← Python レイヤー
│   └── lib/python3.9/site-packages/
└── lib/                      ← カスタムライブラリ

/var/task/                    ← Lambda 関数本体
├── index.js
└── package.json
```

**レイヤーのロード順序:**

```
1. Lambda ランタイムが起動
   ↓
2. /opt/ にレイヤーを展開 (最大5つのレイヤーを順番に)
   ↓
3. /var/task/ に関数本体を配置
   ↓
4. 環境変数を設定
   - NODE_PATH=/opt/nodejs/node_modules:/var/task/node_modules
   ↓
5. ハンドラー関数を実行
```

---

### 💻 実装例

**レイヤーの作成:**

```bash
# レイヤー用のディレクトリ構造を作成
mkdir -p layer/nodejs
cd layer/nodejs

# 依存関係をインストール
npm init -y
npm install aws-sdk lodash moment

# レイヤー用に zip 化
cd ..
zip -r layer.zip nodejs
```

**レイヤーをAWSにアップロード:**

```bash
aws lambda publish-layer-version \
  --layer-name common-libraries \
  --zip-file fileb://layer.zip \
  --compatible-runtimes nodejs18.x
```

**Lambda 関数でレイヤーを使用:**

**template.yaml:**

```yaml
Resources:
  MyFunction:
    Type: AWS::Serverless::Function
    Properties:
      CodeUri: my-function/
      Handler: index.handler
      Runtime: nodejs18.x
      Layers:
        - !Ref CommonLibrariesLayer  # レイヤーを参照

  CommonLibrariesLayer:
    Type: AWS::Serverless::LayerVersion
    Properties:
      LayerName: common-libraries
      ContentUri: layer/
      CompatibleRuntimes:
        - nodejs18.x
```

**Lambda 関数のコード:**

```javascript
// レイヤーのライブラリを使用（require するだけ）
const _ = require('lodash');
const moment = require('moment');

exports.handler = async (event) => {
    const users = _.uniq(['Alice', 'Bob', 'Alice']);
    const now = moment().format('YYYY-MM-DD HH:mm:ss');

    return {
        statusCode: 200,
        body: JSON.stringify({
            users,
            timestamp: now,
        }),
    };
};
```

---

## 2. 環境変数と Secrets Manager 統合

### 📝 機能の詳細

Lambda 関数では**環境変数**を使って、設定値や機密情報を管理できます。

```
【環境変数の仕組み】

Lambda 関数のコード
     │
     │ process.env.DB_HOST を参照
     ▼
┌────────────────────────────────┐
│    Lambda 環境変数              │
│                                │
│  DB_HOST=db.example.com        │
│  DB_PORT=3306                  │
│  API_KEY=secret123             │
│  STAGE=production              │
└────────────────────────────────┘
```

**Secrets Manager との統合:**

```
【Secrets Manager を使った機密情報管理】

Lambda 関数
     │
     │ AWS SDK で Secrets Manager を呼び出し
     ▼
┌────────────────────────────────┐
│   AWS Secrets Manager          │
│                                │
│  ・DB パスワード                │
│  ・API キー                     │
│  ・暗号化済み                   │
│  ・ローテーション対応            │
└────────────────────────────────┘
```

---

### ✅ メリット

**環境変数:**
1. **コードとの分離**: 設定値をコードから分離
2. **環境ごとの切り替え**: dev/staging/production で値を変更
3. **デプロイ不要**: 環境変数の変更だけで設定を更新可能

**Secrets Manager:**
1. **セキュリティ**: 暗号化された状態で保存
2. **監査**: アクセスログが記録される
3. **自動ローテーション**: パスワードの定期的な更新
4. **バージョン管理**: 古いシークレットも保持

---

### ❌ デメリット

**環境変数:**
1. **平文で保存**: 暗号化されない（Secrets Manager を使うべき）
2. **サイズ制限**: 合計 4KB まで
3. **再起動が必要**: 変更後は Lambda インスタンスの再起動が必要

**Secrets Manager:**
1. **レイテンシ**: API 呼び出しが必要（30-100ms）
2. **コスト**: シークレット1個あたり $0.40/月 + API呼び出し料金
3. **複雑さ**: 環境変数より実装が複雑

---

### 🎯 ユースケース

| ユースケース | 推奨方法 |
|-------------|---------|
| **DB接続情報** | Secrets Manager |
| **APIキー・トークン** | Secrets Manager |
| **ステージ名 (dev/prod)** | 環境変数 |
| **テーブル名・バケット名** | 環境変数 |
| **デバッグフラグ** | 環境変数 |

---

### 🔬 技術的原理

**環境変数のライフサイクル:**

```
┌────────────────────────────────────────────┐
│ 1. Lambda 関数のデプロイ時                  │
│    環境変数が設定される                     │
└────────────────────────────────────────────┘
            ▼
┌────────────────────────────────────────────┐
│ 2. Lambda インスタンスの起動 (INITフェーズ) │
│    環境変数が OS 環境変数として設定される   │
└────────────────────────────────────────────┘
            ▼
┌────────────────────────────────────────────┐
│ 3. ハンドラー実行時                         │
│    process.env で参照可能                  │
└────────────────────────────────────────────┘
            ▼
┌────────────────────────────────────────────┐
│ 4. 環境変数の変更                          │
│    → 既存インスタンスは古い値を保持         │
│    → 新しいインスタンスは新しい値を使用     │
└────────────────────────────────────────────┘
```

**Secrets Manager からの取得フロー:**

```
┌──────────────────────┐
│ Lambda 関数 (INIT)   │
└──────────────────────┘
          │
          │ 1回だけ取得（グローバルスコープ）
          ▼
┌──────────────────────────────┐
│  AWS Secrets Manager API     │
│  GetSecretValue()            │
│  所要時間: 30-100ms          │
└──────────────────────────────┘
          │
          ▼
┌──────────────────────────────┐
│  シークレットをキャッシュ     │
│  （ウォームスタート時に再利用）│
└──────────────────────────────┘
          │
          ▼
  ハンドラー実行時に使用
```

---

### 💻 実装例

**環境変数の使用:**

**template.yaml:**

```yaml
Resources:
  MyFunction:
    Type: AWS::Serverless::Function
    Properties:
      CodeUri: my-function/
      Handler: index.handler
      Runtime: nodejs18.x
      Environment:
        Variables:
          DB_HOST: db.example.com
          DB_PORT: 3306
          STAGE: production
```

**index.js:**

```javascript
// 環境変数の取得
const DB_HOST = process.env.DB_HOST;
const DB_PORT = process.env.DB_PORT;
const STAGE = process.env.STAGE;

exports.handler = async (event) => {
    console.log(`Connecting to ${DB_HOST}:${DB_PORT}`);
    console.log(`Stage: ${STAGE}`);

    // ...
};
```

---

**Secrets Manager の使用:**

**template.yaml:**

```yaml
Resources:
  MyFunction:
    Type: AWS::Serverless::Function
    Properties:
      CodeUri: my-function/
      Handler: index.handler
      Runtime: nodejs18.x
      Environment:
        Variables:
          SECRET_NAME: prod/database/credentials
      Policies:
        - Statement:
          - Effect: Allow
            Action:
              - secretsmanager:GetSecretValue
            Resource: !Sub arn:aws:secretsmanager:${AWS::Region}:${AWS::AccountId}:secret:prod/database/credentials-*
```

**index.js (推奨: グローバルスコープでキャッシュ):**

```javascript
const { SecretsManagerClient, GetSecretValueCommand } = require('@aws-sdk/client-secrets-manager');

const client = new SecretsManagerClient({ region: 'ap-northeast-1' });
let cachedSecret = null;

/**
 * シークレットを取得（キャッシュ付き）
 */
async function getSecret() {
    if (cachedSecret) {
        return cachedSecret; // キャッシュを返す
    }

    const command = new GetSecretValueCommand({
        SecretId: process.env.SECRET_NAME,
    });

    const response = await client.send(command);
    cachedSecret = JSON.parse(response.SecretString);

    return cachedSecret;
}

exports.handler = async (event) => {
    // シークレットを取得（INITフェーズで1回、その後はキャッシュから）
    const secret = await getSecret();

    console.log('DB Username:', secret.username);
    // パスワードはログに出力しない！

    // DB接続処理...

    return {
        statusCode: 200,
        body: JSON.stringify({ message: 'Success' }),
    };
};
```

---

## 3. VPC 統合

### 📝 機能の詳細

Lambda を **VPC (Virtual Private Cloud)** に接続することで、プライベートサブネット内のリソース（RDS、ElastiCache など）にアクセスできます。

```
【VPC 統合なしの場合】
┌────────────────┐
│ Lambda 関数    │ (パブリックインターネット上)
└────────────────┘
        │
        X  アクセス不可
        │
┌─────────────────────────────────────┐
│           VPC                       │
│  ┌──────────────────────────────┐  │
│  │  プライベートサブネット        │  │
│  │  ┌────────┐  ┌──────────┐   │  │
│  │  │  RDS   │  │ElastiCache│   │  │
│  │  └────────┘  └──────────┘   │  │
│  └──────────────────────────────┘  │
└─────────────────────────────────────┘


【VPC 統合ありの場合】
┌────────────────┐
│ Lambda 関数    │
└────────────────┘
        │
        │ ENI (Elastic Network Interface)
        ▼
┌─────────────────────────────────────┐
│           VPC                       │
│  ┌──────────────────────────────┐  │
│  │  プライベートサブネット        │  │
│  │  ┌────────┐  ┌──────────┐   │  │
│  │  │  RDS   │  │ElastiCache│   │  │
│  │  │   ✅   │  │    ✅     │   │  │
│  │  └────────┘  └──────────┘   │  │
│  └──────────────────────────────┘  │
└─────────────────────────────────────┘
```

---

### ✅ メリット

1. **プライベートリソースへのアクセス**
   - RDS、ElastiCache、内部APIにアクセス可能

2. **セキュリティの向上**
   - DBをインターネットに公開する必要がない
   - セキュリティグループで細かくアクセス制御

3. **コンプライアンス対応**
   - データがVPC内に留まる（必要な場合）

---

### ❌ デメリット

1. **インターネットアクセスの制約**
   - デフォルトではインターネットにアクセスできない
   - NAT Gateway が必要（コスト: $30-40/月）

2. **複雑性の増加**
   - VPC、サブネット、セキュリティグループの設定が必要

3. **コスト**
   - NAT Gateway のデータ転送料金

---

### 🎯 ユースケース

| ユースケース | VPC統合 |
|-------------|---------|
| **RDS へのアクセス** | 必須 |
| **ElastiCache へのアクセス** | 必須 |
| **内部 API へのアクセス** | 必須 |
| **外部 API のみ** | 不要 |
| **DynamoDB のみ** | 不要（VPC エンドポイント推奨） |

---

### 🔬 技術的原理

**旧アーキテクチャ (2019年以前):**

```
リクエスト → Lambda起動 → ENI作成 (10-30秒) → VPC接続 → 処理
              ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
              コールドスタートが非常に遅い
```

**新アーキテクチャ (Hyperplane ENI):**

```
┌──────────────────────────────────────────────┐
│        Lambda Service                        │
│                                              │
│  ┌─────────────────────────────────────┐   │
│  │  Hyperplane ENI Pool (共有)         │   │
│  │  ┌─────┐ ┌─────┐ ┌─────┐ ┌─────┐  │   │
│  │  │ ENI │ │ ENI │ │ ENI │ │ ENI │  │   │
│  │  └─────┘ └─────┘ └─────┘ └─────┘  │   │
│  └─────────────────────────────────────┘   │
│          │       │       │       │          │
└──────────┼───────┼───────┼───────┼──────────┘
           ▼       ▼       ▼       ▼
  ┌──────────────────────────────────────────┐
  │               VPC                        │
  │  各 Lambda インスタンスが ENI を共有      │
  └──────────────────────────────────────────┘

利点:
✅ ENI の作成が不要（事前に作成済み）
✅ コールドスタートへの影響が最小化
✅ 数百msの追加レイテンシのみ
```

**インターネットアクセスの仕組み:**

```
【NAT Gateway を使う場合】

Lambda (VPC内)
    │
    ▼
┌───────────────────────────────────────┐
│  プライベートサブネット                │
│  ┌──────────┐                         │
│  │ Lambda   │                         │
│  └──────────┘                         │
│      │                                │
│      └─→ ルートテーブル: 0.0.0.0/0 → NAT GW
└───────────────────────────────────────┘
          │
          ▼
┌───────────────────────────────────────┐
│  パブリックサブネット                  │
│  ┌──────────────┐                     │
│  │ NAT Gateway  │→ Internet Gateway   │
│  └──────────────┘                     │
└───────────────────────────────────────┘
          │
          ▼
    インターネット
```

---

### 💻 実装例

**template.yaml:**

```yaml
Resources:
  MyFunction:
    Type: AWS::Serverless::Function
    Properties:
      CodeUri: my-function/
      Handler: index.handler
      Runtime: nodejs18.x
      VpcConfig:
        SecurityGroupIds:
          - sg-0123456789abcdef0  # セキュリティグループ
        SubnetIds:
          - subnet-0123456789abcdef0  # プライベートサブネット
          - subnet-0fedcba9876543210  # 冗長化のため2つ以上推奨
      Policies:
        - VPCAccessPolicy: {}
      Environment:
        Variables:
          DB_HOST: database.vpc-internal.local
```

**index.js (RDS への接続):**

```javascript
const mysql = require('mysql2/promise');

let connection = null;

/**
 * DB接続をグローバルスコープで管理（再利用）
 */
async function getDbConnection() {
    if (connection) {
        return connection;
    }

    connection = await mysql.createConnection({
        host: process.env.DB_HOST,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME,
    });

    return connection;
}

exports.handler = async (event) => {
    const db = await getDbConnection();

    const [rows] = await db.execute('SELECT * FROM users WHERE id = ?', [event.pathParameters.userId]);

    return {
        statusCode: 200,
        body: JSON.stringify(rows[0]),
    };
};
```

---

## 4. 予約済み同時実行数 (Reserved Concurrency)

### 📝 機能の詳細

Lambda の**同時実行数を予約**することで、その関数専用のキャパシティを確保します。

```
【予約なしの場合】
┌──────────────────────────────────────────┐
│ アカウント全体の同時実行数: 1000         │
│                                          │
│  Lambda A: 500  (バースト時)             │
│  Lambda B: 400  (バースト時)             │
│  Lambda C: 100                           │
│  ────────────────────────                │
│  合計: 1000 (上限に達した！)              │
│                                          │
│  → Lambda C が実行できない ❌            │
└──────────────────────────────────────────┘


【予約ありの場合】
┌──────────────────────────────────────────┐
│ アカウント全体の同時実行数: 1000         │
│                                          │
│  Lambda A: 最大400 (予約済み)            │
│  Lambda B: 最大400 (予約済み)            │
│  Lambda C: 最大200 (予約済み)            │
│  ────────────────────────                │
│  合計: 1000                              │
│                                          │
│  → Lambda C は確実に実行できる ✅        │
└──────────────────────────────────────────┘
```

---

### ✅ メリット

1. **リソースの確保**
   - 重要な関数のキャパシティを保証

2. **他の関数からの影響を防ぐ**
   - バーストトラフィックから保護

3. **スロットリング制御**
   - 意図的に同時実行数を制限（下流システムの保護）

---

### ❌ デメリット

1. **柔軟性の低下**
   - 予約した分は他の関数で使えない

2. **設定の複雑さ**
   - 適切な値の設定が難しい

---

### 🎯 ユースケース

| ユースケース | 説明 |
|-------------|------|
| **本番の重要API** | 必ず実行可能にする |
| **バッチ処理の制限** | DB負荷を抑えるため同時実行を制限 |
| **開発環境の隔離** | 本番環境のキャパシティを確保 |

---

### 💻 実装例

**template.yaml:**

```yaml
Resources:
  CriticalFunction:
    Type: AWS::Serverless::Function
    Properties:
      CodeUri: critical-function/
      Handler: index.handler
      Runtime: nodejs18.x
      ReservedConcurrentExecutions: 100  # 100 の同時実行を予約
```

---

## 5. Provisioned Concurrency（予約済み同時実行数 - ウォーム）

### 📝 機能の詳細

**常時ウォーム状態の Lambda インスタンスを維持**し、コールドスタートを完全に排除します。

```
【通常の Lambda】
リクエスト → コールドスタート (500ms) → 実行 (50ms)
             ~~~~~~~~~~~~~~~
             遅い！


【Provisioned Concurrency】
┌────────────────────────────────────┐
│ 常時5個のインスタンスがウォーム     │
│ ┌────┐ ┌────┐ ┌────┐ ┌────┐ ┌────┐│
│ │待機│ │待機│ │待機│ │待機│ │待機││
│ └────┘ └────┘ └────┘ └────┘ └────┘│
└────────────────────────────────────┘
           │
    リクエスト → 即座に実行 (50ms)
           ✅ コールドスタートなし
```

---

### ✅ メリット

1. **レイテンシの安定化**: コールドスタートゼロ
2. **予測可能なパフォーマンス**: 常に高速

---

### ❌ デメリット

1. **コスト**: 通常料金 + 予約料金（約$15/月 per インスタンス）
2. **過剰プロビジョニングのリスク**: 使わなくても課金

---

### 🎯 ユースケース

- レイテンシ最重要の API
- トラフィックパターンが予測可能な場合

---

このドキュメントは非常に長くなるため、残りの機能（DLQ、X-Ray、SnapStart など）と06章以降は次のメッセージで続けます。まずはここまでの進捗を確認させてください。

---

## 🎓 まとめ（第1部）

この章では、Lambda の主要機能を詳しく学びました:

✅ **Lambda レイヤー**: 共通ライブラリの再利用
✅ **環境変数と Secrets Manager**: 設定と機密情報の管理
✅ **VPC 統合**: プライベートリソースへのアクセス
✅ **予約済み同時実行数**: リソースの確保
✅ **Provisioned Concurrency**: コールドスタート対策

---

## 📚 参考リソース

- [Lambda レイヤー公式ドキュメント](https://docs.aws.amazon.com/lambda/latest/dg/configuration-layers.html)
- [Secrets Manager 統合](https://docs.aws.amazon.com/secretsmanager/latest/userguide/lambda-functions.html)
- [VPC 統合のベストプラクティス](https://docs.aws.amazon.com/lambda/latest/dg/foundation-networking.html)
