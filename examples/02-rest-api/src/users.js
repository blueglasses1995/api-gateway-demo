/**
 * REST API with CRUD operations
 * DynamoDB を使ったユーザー管理 API
 */

const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, GetCommand, PutCommand, DeleteCommand, ScanCommand } = require('@aws-sdk/lib-dynamodb');

const client = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(client);

const TABLE_NAME = process.env.TABLE_NAME;

exports.handler = async (event) => {
    console.log('Event:', JSON.stringify(event, null, 2));

    const method = event.httpMethod;
    const path = event.path;

    try {
        // GET /users - ユーザー一覧取得
        if (method === 'GET' && path === '/users') {
            const result = await docClient.send(new ScanCommand({
                TableName: TABLE_NAME,
            }));

            return success(result.Items);
        }

        // POST /users - ユーザー作成
        if (method === 'POST' && path === '/users') {
            const body = JSON.parse(event.body);

            if (!body.name || !body.email) {
                return error(400, 'name and email are required');
            }

            const userId = generateId();
            const user = {
                userId,
                name: body.name,
                email: body.email,
                createdAt: new Date().toISOString(),
            };

            await docClient.send(new PutCommand({
                TableName: TABLE_NAME,
                Item: user,
            }));

            return success(user, 201);
        }

        // GET /users/{userId} - ユーザー詳細取得
        if (method === 'GET' && event.pathParameters?.userId) {
            const result = await docClient.send(new GetCommand({
                TableName: TABLE_NAME,
                Key: { userId: event.pathParameters.userId },
            }));

            if (!result.Item) {
                return error(404, 'User not found');
            }

            return success(result.Item);
        }

        // DELETE /users/{userId} - ユーザー削除
        if (method === 'DELETE' && event.pathParameters?.userId) {
            await docClient.send(new DeleteCommand({
                TableName: TABLE_NAME,
                Key: { userId: event.pathParameters.userId },
            }));

            return success({ message: 'User deleted' });
        }

        return error(404, 'Not Found');

    } catch (err) {
        console.error('Error:', err);
        return error(500, err.message);
    }
};

function success(data, statusCode = 200) {
    return {
        statusCode,
        headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
        },
        body: JSON.stringify(data),
    };
}

function error(statusCode, message) {
    return {
        statusCode,
        headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
        },
        body: JSON.stringify({ error: message }),
    };
}

function generateId() {
    return Math.random().toString(36).substring(2, 15);
}
