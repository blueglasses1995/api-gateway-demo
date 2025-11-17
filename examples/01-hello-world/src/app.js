/**
 * Hello World Lambda 関数
 * 最もシンプルな Lambda + API Gateway の例
 */

exports.handler = async (event) => {
    console.log('Event:', JSON.stringify(event, null, 2));

    const name = event.queryStringParameters?.name || 'World';

    return {
        statusCode: 200,
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            message: `Hello, ${name}!`,
            timestamp: new Date().toISOString(),
            requestId: event.requestContext.requestId,
        }),
    };
};
