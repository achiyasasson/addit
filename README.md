# AddIt Pro — רשימות קניות ומשימות משותפות + חיבור פתוח לסוכני AI

העתק משודרג ופתוח לאפליקציית **AddIt (`additlist.com`)** עם סנכרון בזמן אמת (SSE), מאגר מוצרים ישראלי, השוואת מחירים בין 6 רשתות שיווק, קבלות שמורות, וחיבור מלא וחינמי לסוכני AI דרך **MCP (Streamable HTTP + Local Stdio)**, **REST API + OpenAPI 3.1** ו-**Webhooks**.

## הפעלה מהירה

```bash
npm install
npm run build
npm start
```

- **אפליקציית הווב:** `http://localhost:3456`
- **שרת MCP מרוחק (Streamable HTTP):** `http://localhost:3456/mcp`
- **שרת MCP מקומי (Local Stdio):** `node server/mcp-stdio.mjs`
- **מפרט OpenAPI 3.1:** `http://localhost:3456/openapi.json`

## חיבור סוכני AI

### Antigravity / Cursor / Windsurf (`mcp_config.json` / `mcp.json`)
```json
{
  "mcpServers": {
    "addit": {
      "serverUrl": "http://localhost:3456/mcp"
    }
  }
}
```

### Claude Code (CLI)
```bash
claude mcp add --transport http addit http://localhost:3456/mcp
```

### Claude Desktop (Local Stdio)
```json
{
  "mcpServers": {
    "addit": {
      "command": "node",
      "args": ["/home/achiyasasson/addit/server/mcp-stdio.mjs"]
    }
  }
}
```

## בדיקות
```bash
npm test
npm run check:contrast
```
