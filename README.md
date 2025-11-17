# API Gateway + Lambda 開発ハンズオン教材

モノリス・コンテナ経験者のための、AWS Lambda でのサーバーレス開発完全ガイド

## 🎯 この教材について

この教材は、モノリスアプリケーションやコンテナベースのマイクロサービスを開発してきたエンジニアが、**AWS Lambda + API Gateway** による開発の楽さと強力さを実感できるように設計されています。

### 対象読者
- モノリスアプリケーション開発経験者
- Docker/Kubernetes でのコンテナ開発経験者
- サーバーレスアーキテクチャに興味がある方
- インフラ管理の負担を減らしたい方

### この教材で学べること
✅ ローカルでの Lambda 開発環境構築
✅ Lambda と API Gateway の技術的原理（図解付き）
✅ AWS へのデプロイとバージョン管理
✅ 各機能のメリット・デメリット・ユースケース
✅ Lambda 以外のバックエンド統合パターン
✅ 実践的なハンズオン演習

---

## 📚 教材の構成

### 第1章: 導入編
- **[01_概要とLambdaのメリット](./docs/01_概要とLambdaのメリット.md)**
  - モノリス・コンテナとの比較
  - Lambda が解決する課題
  - コスト・運用面での優位性

### 第2章: 環境構築編
- **[02_ローカル開発環境のセットアップ](./docs/02_ローカル開発環境のセットアップ.md)**
  - 必要なツールのインストール
  - SAM CLI / Serverless Framework のセットアップ
  - ローカル開発の実践手順

### 第3章: 技術基礎編
- **[03_LambdaとAPIGatewayの技術的原理](./docs/03_LambdaとAPIGatewayの技術的原理.md)**
  - Lambda の内部アーキテクチャ
  - コールドスタート・ウォームスタートの仕組み
  - API Gateway のリクエストフロー
  - イベント駆動アーキテクチャの理解

### 第4章: 実践編
- **[04_基本的なLambda関数の作成](./docs/04_基本的なLambda関数の作成.md)**
  - 初めての Lambda 関数作成
  - ローカルテスト実行
  - デバッグ方法

### 第5章: Lambda 機能詳細編
- **[05_Lambdaの主要機能詳細](./docs/05_Lambdaの主要機能詳細.md)**
  - 環境変数とシークレット管理
  - Lambda レイヤー（共通ライブラリの管理）
  - VPC 統合
  - 予約済み同時実行数
  - デッドレターキュー（DLQ）
  - 各機能のメリット・デメリット・ユースケース

### 第6章: API Gateway 機能詳細編
- **[06_APIGatewayの主要機能詳細](./docs/06_APIGatewayの主要機能詳細.md)**
  - REST API vs HTTP API vs WebSocket API
  - 認証・認可（API Key, Cognito, Lambda Authorizer）
  - リクエスト検証とマッピングテンプレート
  - レスポンス変換
  - スロットリング・クォータ管理
  - CORS 設定
  - カスタムドメイン

### 第7章: デプロイ編
- **[07_AWSへのデプロイ方法](./docs/07_AWSへのデプロイ方法.md)**
  - SAM を使ったデプロイ
  - Serverless Framework を使ったデプロイ
  - AWS CDK を使ったデプロイ
  - デプロイ戦略（Blue/Green、カナリア）

### 第8章: バージョン管理・CI/CD編
- **[08_バージョン管理とCI_CD](./docs/08_バージョン管理とCI_CD.md)**
  - Lambda のバージョンとエイリアス
  - 環境の分離（dev/staging/production）
  - GitHub Actions での CI/CD パイプライン
  - ロールバック戦略

### 第9章: 応用編
- **[09_Lambda以外のバックエンド統合](./docs/09_Lambda以外のバックエンド統合.md)**
  - DynamoDB との直接統合
  - S3 との統合
  - SQS/SNS との統合
  - Step Functions との連携
  - HTTP エンドポイントへのプロキシ

---

## 🚀 クイックスタート

### 前提条件
- Node.js 18.x 以上
- Python 3.9 以上（Python Lambda を使う場合）
- AWS アカウント
- Git

### 最速で始める（5分）

```bash
# リポジトリのクローン
git clone <このリポジトリのURL>
cd api-gateway-demo

# SAM CLI のインストール（macOS）
brew install aws-sam-cli

# サンプルプロジェクトの作成
sam init --runtime nodejs18.x --name hello-world-api --app-template hello-world

# ローカルで実行
cd hello-world-api
sam build
sam local start-api

# 別のターミナルでテスト
curl http://localhost:3000/hello
```

詳細は [02_ローカル開発環境のセットアップ](./docs/02_ローカル開発環境のセットアップ.md) を参照してください。

---

## 💡 なぜ Lambda なのか？（3分で理解）

### モノリス・コンテナ開発者が Lambda を選ぶ理由

| 従来の方法 | Lambda の場合 |
|-----------|--------------|
| サーバーの管理・パッチ適用が必要 | **サーバー管理不要** |
| 常時起動によるコスト | **使った分だけ課金**（実行時間のみ） |
| スケーリングの設定・管理 | **自動スケーリング**（0→1000並列も瞬時） |
| デプロイに数分〜数十分 | **数秒でデプロイ** |
| 言語・ランタイムのバージョン管理 | **マネージドランタイム**で自動更新可能 |

### 具体的なコスト例

**従来（EC2 t3.small 常時起動）**
- 月額: 約 $15〜20
- トラフィックが少なくても固定費

**Lambda の場合**
- 月100万リクエスト、1リクエスト100ms実行
- 約 $0.20〜$2
- **最大10倍以上のコスト削減**

詳細は [01_概要とLambdaのメリット](./docs/01_概要とLambdaのメリット.md) へ

---

## 📂 プロジェクト構成

```
api-gateway-demo/
├── README.md                          # このファイル
├── docs/                              # ハンズオン教材ドキュメント
│   ├── 01_概要とLambdaのメリット.md
│   ├── 02_ローカル開発環境のセットアップ.md
│   ├── 03_LambdaとAPIGatewayの技術的原理.md
│   ├── 04_基本的なLambda関数の作成.md
│   ├── 05_Lambdaの主要機能詳細.md
│   ├── 06_APIGatewayの主要機能詳細.md
│   ├── 07_AWSへのデプロイ方法.md
│   ├── 08_バージョン管理とCI_CD.md
│   └── 09_Lambda以外のバックエンド統合.md
├── examples/                          # 実践サンプルコード
│   ├── 01-hello-world/               # 基本的な Lambda 関数
│   ├── 02-rest-api/                  # REST API 実装
│   ├── 03-dynamodb-crud/             # DynamoDB 連携
│   ├── 04-auth-api/                  # 認証付き API
│   ├── 05-layer-example/             # Lambda レイヤーの使用例
│   ├── 06-s3-integration/            # S3 直接統合
│   └── 07-stepfunctions/             # Step Functions 連携
└── templates/                         # プロジェクトテンプレート
    ├── sam-template.yaml             # SAM テンプレート
    ├── serverless.yml                # Serverless Framework
    └── cdk/                          # AWS CDK サンプル
```

---

## 🎓 学習の進め方

### 推奨学習パス

1. **[01章] 概要を読む**（15分）
   - Lambda のメリットを理解

2. **[02章] 環境構築**（30分）
   - ローカル開発環境のセットアップ

3. **[03章] 技術原理を学ぶ**（45分）
   - アーキテクチャの理解

4. **[04章] 手を動かす**（1時間）
   - 初めての Lambda 関数作成

5. **[05-06章] 機能を深掘り**（各1時間）
   - 実務で使う機能を詳細に学習

6. **[07-08章] デプロイ・運用**（1.5時間）
   - 本番運用の実践

7. **[09章] 応用パターン**（1時間）
   - より高度な統合パターン

**合計学習時間: 約7〜8時間**

---

## 🛠 サンプルコード実行方法

各サンプルディレクトリに移動して：

```bash
cd examples/01-hello-world

# 依存関係のインストール
npm install

# ローカル実行
sam build
sam local start-api

# AWS へデプロイ
sam deploy --guided
```

---

## 🤝 コントリビューション

このハンズオン教材へのフィードバックや改善提案を歓迎します！

---

## 📞 サポート

質問や問題がある場合は、Issue を作成してください。

---

## 📖 参考リソース

- [AWS Lambda 公式ドキュメント](https://docs.aws.amazon.com/lambda/)
- [API Gateway 公式ドキュメント](https://docs.aws.amazon.com/apigateway/)
- [AWS SAM 公式ドキュメント](https://docs.aws.amazon.com/serverless-application-model/)
- [Serverless Framework 公式サイト](https://www.serverless.com/)

---

**それでは、サーバーレスの世界へようこそ！** 🚀
