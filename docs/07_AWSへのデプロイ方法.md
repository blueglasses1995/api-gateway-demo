# 07. AWS へのデプロイ方法

## 📖 この章で学ぶこと

- SAM を使った AWS へのデプロイ
- デプロイ戦略（All-at-once, Canary, Linear）
- デプロイ後の確認方法
- ロールバック方法
- 本番環境へのデプロイベストプラクティス

---

## 🚀 SAM を使った初めてのデプロイ

### ステップ1: プロジェクトのビルド

```bash
# プロジェクトのビルド
sam build

# 出力:
# Building codeuri: /path/to/my-function runtime: nodejs18.x ...
# Build Succeeded
```

---

### ステップ2: デプロイの実行

```bash
# 初回デプロイ（ガイド付き）
sam deploy --guided
```

**対話的な質問:**

```
Setting default arguments for 'sam deploy'
=========================================
Stack Name [sam-app]: my-lambda-api
AWS Region [us-east-1]: ap-northeast-1
#Shows you resources changes to be deployed and require a 'Y' to initiate deploy
Confirm changes before deploy [y/N]: y
#SAM needs permission to be able to create roles to connect to the resources in your template
Allow SAM CLI IAM role creation [Y/n]: Y
#Preserves the state of previously provisioned resources when an operation fails
Disable rollback [y/N]: N
HelloWorldFunction may not have authorization defined, Is this okay? [y/N]: y
Save arguments to configuration file [Y/n]: Y
SAM configuration file [samconfig.toml]: samconfig.toml
SAM configuration environment [default]: default
```

---

### ステップ3: デプロイの実行結果

```
Deploying with following values
===============================
Stack name                   : my-lambda-api
Region                       : ap-northeast-1
Confirm changeset            : True
Disable rollback             : False
Deployment s3 bucket         : aws-sam-cli-managed-default-samclisourcebucket-xxxxx
Capabilities                 : ["CAPABILITY_IAM"]
Parameter overrides          : {}
Signing Profiles             : {}

Initiating deployment
=====================

Waiting for changeset to be created..

CloudFormation stack changeset
-------------------------------------------------------------------------------------------------
Operation                LogicalResourceId        ResourceType             Replacement
-------------------------------------------------------------------------------------------------
+ Add                    HelloWorldFunction       AWS::Lambda::Function    N/A
+ Add                    ServerlessRestApi        AWS::ApiGateway::RestApi N/A
-------------------------------------------------------------------------------------------------

Changeset created successfully. arn:aws:cloudformation:...

Preview changeset before deploying? [y/N]: y

Deploy this changeset? [y/N]: y

2025-11-17 12:00:00 - Waiting for stack create/update to complete

CloudFormation events from stack operations
-------------------------------------------------------------------------------------------------
ResourceStatus           ResourceType             LogicalResourceId        ResourceStatusReason
-------------------------------------------------------------------------------------------------
CREATE_IN_PROGRESS       AWS::Lambda::Function    HelloWorldFunction       -
CREATE_COMPLETE          AWS::Lambda::Function    HelloWorldFunction       -
CREATE_IN_PROGRESS       AWS::ApiGateway::RestApi ServerlessRestApi        -
CREATE_COMPLETE          AWS::ApiGateway::RestApi ServerlessRestApi        -
CREATE_COMPLETE          AWS::CloudFormation::Stack my-lambda-api          -
-------------------------------------------------------------------------------------------------

Successfully created/updated stack - my-lambda-api in ap-northeast-1

Outputs
-------------------------------------------------------------------------------------------------
Key                 HelloWorldApi
Description         API Gateway endpoint URL
Value               https://abcd1234.execute-api.ap-northeast-1.amazonaws.com/Prod/hello/
-------------------------------------------------------------------------------------------------
```

---

### ステップ4: デプロイされた API のテスト

```bash
# 出力された URL にアクセス
curl https://abcd1234.execute-api.ap-northeast-1.amazonaws.com/Prod/hello/

# レスポンス:
# {"message":"hello world"}
```

---

## 🔄 2回目以降のデプロイ

初回デプロイで `samconfig.toml` が作成されるため、2回目以降は簡単です。

```bash
# コードを修正

# ビルド
sam build

# デプロイ（設定ファイルを使用）
sam deploy
```

**samconfig.toml の内容:**

```toml
version = 0.1
[default]
[default.deploy]
[default.deploy.parameters]
stack_name = "my-lambda-api"
s3_bucket = "aws-sam-cli-managed-default-samclisourcebucket-xxxxx"
s3_prefix = "my-lambda-api"
region = "ap-northeast-1"
confirm_changeset = true
capabilities = "CAPABILITY_IAM"
image_repositories = []
```

---

## 📊 デプロイ戦略

### 1. All-at-once デプロイ (デフォルト)

**仕組み:**

```
┌────────────────────────────────────┐
│ 旧バージョン (v1)                   │
│ 100% のトラフィック                 │
└────────────────────────────────────┘
           ▼
    デプロイ実行
           ▼
┌────────────────────────────────────┐
│ 新バージョン (v2)                   │
│ 100% のトラフィック (即座に切り替え) │
└────────────────────────────────────┘
```

**メリット:**
- ✅ シンプル
- ✅ デプロイが速い

**デメリット:**
- ❌ バグがあると全体に影響
- ❌ ロールバックが必要

---

### 2. Canary デプロイ

**仕組み:**

```
デプロイ開始
┌────────────────────────────────────┐
│ v1: 90% トラフィック                │
│ v2: 10% トラフィック (Canary)       │
└────────────────────────────────────┘
           ▼
    10分後（CloudWatch で監視）
           ▼
    エラーなし？
      YES ▼
┌────────────────────────────────────┐
│ v2: 100% トラフィック (全切り替え)   │
└────────────────────────────────────┘

    エラーあり？
      NO ▼
    自動ロールバック
```

**template.yaml の設定:**

```yaml
Resources:
  HelloWorldFunction:
    Type: AWS::Serverless::Function
    Properties:
      CodeUri: hello-world/
      Handler: app.lambdaHandler
      Runtime: nodejs18.x
      AutoPublishAlias: live  # エイリアスを自動作成
      DeploymentPreference:
        Type: Canary10Percent10Minutes
        Alarms:
          - !Ref CanaryErrorsAlarm
        Hooks:
          PreTraffic: !Ref PreTrafficHook
          PostTraffic: !Ref PostTrafficHook

  CanaryErrorsAlarm:
    Type: AWS::CloudWatch::Alarm
    Properties:
      AlarmDescription: Lambda function errors
      MetricName: Errors
      Namespace: AWS/Lambda
      Statistic: Sum
      Period: 60
      EvaluationPeriods: 2
      Threshold: 1
      ComparisonOperator: GreaterThanThreshold
```

**Canary のバリエーション:**

| タイプ | 説明 |
|--------|------|
| **Canary10Percent5Minutes** | 10% のトラフィックを5分間、その後100% |
| **Canary10Percent10Minutes** | 10% のトラフィックを10分間、その後100% |
| **Canary10Percent30Minutes** | 10% のトラフィックを30分間、その後100% |

---

### 3. Linear デプロイ

**仕組み:**

```
デプロイ開始
┌────────────────────────────────────┐
│ v1: 100%, v2: 0%                   │
└────────────────────────────────────┘
           ▼ 10分後
┌────────────────────────────────────┐
│ v1: 90%, v2: 10%                   │
└────────────────────────────────────┘
           ▼ 10分後
┌────────────────────────────────────┐
│ v1: 80%, v2: 20%                   │
└────────────────────────────────────┘
           ▼ ...
┌────────────────────────────────────┐
│ v1: 0%, v2: 100% (完全切り替え)     │
└────────────────────────────────────┘
```

**Linear のバリエーション:**

| タイプ | 説明 |
|--------|------|
| **Linear10PercentEvery1Minute** | 1分ごとに10%ずつ増加 |
| **Linear10PercentEvery2Minutes** | 2分ごとに10%ずつ増加 |
| **Linear10PercentEvery10Minutes** | 10分ごとに10%ずつ増加 |

---

## 🛡️ デプロイフック（Pre/Post Traffic）

デプロイ前後に Lambda 関数を実行して検証できます。

```
┌────────────────────────────────────┐
│ 1. PreTraffic Hook                 │
│    新バージョンが正常か事前テスト    │
└────────────────────────────────────┘
           ▼ 成功
┌────────────────────────────────────┐
│ 2. トラフィックシフト開始           │
└────────────────────────────────────┘
           ▼
┌────────────────────────────────────┐
│ 3. PostTraffic Hook                │
│    デプロイ後の統合テスト           │
└────────────────────────────────────┘
           ▼ 成功
    デプロイ完了
```

**PreTrafficHook の実装例:**

```javascript
// pre-traffic-hook.js
exports.handler = async (event) => {
    const { deploymentId, lifecycleEventHookExecutionId } = event;

    console.log('Running pre-traffic validation...');

    try {
        // 新バージョンの Lambda をテスト
        const newVersion = event.newVersion;

        // ヘルスチェックなどを実行
        const isHealthy = await checkHealth(newVersion);

        if (!isHealthy) {
            throw new Error('Health check failed');
        }

        // CodeDeploy に成功を通知
        await reportSuccess(deploymentId, lifecycleEventHookExecutionId);

        return 'Validation passed';
    } catch (err) {
        console.error('Validation failed:', err);

        // CodeDeploy に失敗を通知 → ロールバック
        await reportFailure(deploymentId, lifecycleEventHookExecutionId);

        throw err;
    }
};

async function checkHealth(version) {
    // ヘルスチェックロジック
    return true;
}

async function reportSuccess(deploymentId, hookExecutionId) {
    const codedeploy = new AWS.CodeDeploy();
    await codedeploy.putLifecycleEventHookExecutionStatus({
        deploymentId,
        lifecycleEventHookExecutionId: hookExecutionId,
        status: 'Succeeded',
    }).promise();
}

async function reportFailure(deploymentId, hookExecutionId) {
    const codedeploy = new AWS.CodeDeploy();
    await codedeploy.putLifecycleEventHookExecutionStatus({
        deploymentId,
        lifecycleEventHookExecutionId: hookExecutionId,
        status: 'Failed',
    }).promise();
}
```

---

## 🔙 ロールバック方法

### 方法1: エイリアスを使った即座のロールバック

```bash
# 現在のエイリアスの確認
aws lambda get-alias --function-name HelloWorldFunction --name live

# 前のバージョンに切り替え
aws lambda update-alias \
  --function-name HelloWorldFunction \
  --name live \
  --function-version 3  # 前のバージョン番号
```

---

### 方法2: CloudFormation スタックのロールバック

```bash
# スタック全体をロールバック
aws cloudformation rollback-stack --stack-name my-lambda-api
```

---

## 🌍 環境ごとのデプロイ (dev/staging/production)

### 環境ごとの設定ファイル

**samconfig.toml:**

```toml
version = 0.1

[dev]
[dev.deploy.parameters]
stack_name = "my-lambda-api-dev"
region = "ap-northeast-1"
capabilities = "CAPABILITY_IAM"
parameter_overrides = "Stage=dev"

[staging]
[staging.deploy.parameters]
stack_name = "my-lambda-api-staging"
region = "ap-northeast-1"
capabilities = "CAPABILITY_IAM"
parameter_overrides = "Stage=staging"

[prod]
[prod.deploy.parameters]
stack_name = "my-lambda-api-prod"
region = "ap-northeast-1"
capabilities = "CAPABILITY_IAM"
parameter_overrides = "Stage=prod"
```

**デプロイコマンド:**

```bash
# 開発環境にデプロイ
sam build
sam deploy --config-env dev

# ステージング環境にデプロイ
sam deploy --config-env staging

# 本番環境にデプロイ（Canary デプロイ）
sam deploy --config-env prod
```

---

## 🎓 まとめ

この章では、Lambda を AWS にデプロイする方法を学びました:

✅ **SAM を使ったデプロイ**: `sam build` → `sam deploy`
✅ **デプロイ戦略**: All-at-once, Canary, Linear
✅ **デプロイフック**: Pre/Post Traffic 検証
✅ **ロールバック**: エイリアス切り替え
✅ **環境分離**: dev/staging/production

---

## 🎯 次のステップ

デプロイ方法を理解したら、バージョン管理とCI/CDを学びましょう！

👉 **[08_バージョン管理とCI_CD](./08_バージョン管理とCI_CD.md)** へ進む

---

## 📚 参考リソース

- [SAM デプロイガイド](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/sam-cli-command-reference-sam-deploy.html)
- [Lambda デプロイ戦略](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/automating-updates-to-serverless-apps.html)
- [CodeDeploy Hooks](https://docs.aws.amazon.com/codedeploy/latest/userguide/reference-appspec-file-structure-hooks.html)
