const WebSocket = require("ws");
const port = Number(process.env.PORT || 7777);
const wss = new WebSocket.Server({ port });

wss.on("connection", (ws) => {
  ws.on("message", (raw) => {
    wss.clients.forEach((client) => {
      if (client !== ws && client.readyState === WebSocket.OPEN) {
        client.send(raw.toString());
      }
    });
  });
});

console.log(`TRYTOLIFE WS server running on :${port}`);
