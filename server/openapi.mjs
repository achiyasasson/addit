// OpenAPI 3.1 Specification for AddIt Pro REST API (for ChatGPT Actions, LangChain, n8n, custom AI agents)

export function buildOpenApiSpec(baseUrl = 'http://localhost:3456') {
  return {
    openapi: '3.1.0',
    info: {
      title: 'AddIt Pro — Shared Shopping & Tasks List API',
      version: '1.0.0',
      description:
        'Open REST API & Model Context Protocol (MCP) backend for AddIt Pro. Connect AI agents (Claude, ChatGPT, Antigravity, Cursor, Windsurf, LangChain, n8n) to read and modify shared shopping & task lists in real time, convert recipes into categorized grocery items, and compare Israeli supermarket basket prices.',
    },
    servers: [{ url: baseUrl }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          description: 'Personal or agent API key created in AddIt Pro -> AI Agents (format: addit_sk_...)',
        },
      },
    },
    security: [{ bearerAuth: [] }],
    paths: {
      '/mcp': {
        post: {
          operationId: 'mcpJsonRpc',
          summary: 'Model Context Protocol (Streamable HTTP JSON-RPC 2.0)',
          description: 'Connect any MCP-compatible AI agent to this endpoint. Supports initialize, tools/list, tools/call, resources/list, resources/read, prompts/list, prompts/get.',
          responses: { '200': { description: 'JSON-RPC 2.0 response' } },
        },
      },
      '/api/v1/lists': {
        get: {
          operationId: 'listLists',
          summary: 'List all shopping & task lists with active/cart counts and totals',
          responses: { '200': { description: 'Array of lists' } },
        },
        post: {
          operationId: 'createList',
          summary: 'Create a new shopping or task list',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['name'],
                  properties: {
                    name: { type: 'string' },
                    type: { type: 'string', enum: ['shopping', 'tasks'] },
                    color: { type: 'string' },
                  },
                },
              },
            },
          },
          responses: { '201': { description: 'Created list' } },
        },
      },
      '/api/v1/lists/{listId}': {
        get: {
          operationId: 'getList',
          summary: 'Get full list details, items, members, and totals',
          parameters: [{ name: 'listId', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'List object with items' } },
        },
      },
      '/api/v1/lists/{listId}/items': {
        post: {
          operationId: 'addItems',
          summary: 'Add one or multiple items with natural Hebrew/English quantity parsing & auto-categorization',
          parameters: [{ name: 'listId', in: 'path', required: true, schema: { type: 'string' } }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    text: { type: 'string', description: 'Natural string like "2 ק״ג עגבניות" or multiline recipe text' },
                    items: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          name: { type: 'string' },
                          amount: { type: 'number' },
                          unit: { type: 'string' },
                          category_id: { type: 'string' },
                          price: { type: 'number' },
                          notes: { type: 'string' },
                          tags: { type: 'array', items: { type: 'string' } },
                          assignee: { type: 'string' },
                          due_date: { type: 'string' },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          responses: { '201': { description: 'Added/merged items' } },
        },
      },
      '/api/v1/items/{itemId}': {
        patch: {
          operationId: 'updateItem',
          summary: 'Update or check/uncheck an item',
          parameters: [{ name: 'itemId', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Updated item' } },
        },
        delete: {
          operationId: 'deleteItem',
          summary: 'Delete an item from a list',
          parameters: [{ name: 'itemId', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Deleted confirmation' } },
        },
      },
      '/api/v1/lists/{listId}/compare-prices': {
        get: {
          operationId: 'compareSupermarketPrices',
          summary: 'Compare active list basket prices across 6 Israeli supermarket chains',
          parameters: [{ name: 'listId', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Price comparison matrix and savings summary' } },
        },
      },
      '/api/v1/lists/{listId}/cart/clear': {
        post: {
          operationId: 'clearCart',
          summary: 'Clear all checked (in-cart) items from a list',
          parameters: [{ name: 'listId', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Cleared count' } },
        },
      },
      '/api/v1/lists/{listId}/cart/return': {
        post: {
          operationId: 'returnCartToList',
          summary: 'Uncheck all in-cart items and return them to the active list',
          parameters: [{ name: 'listId', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Restored count' } },
        },
      },
    },
  };
}
