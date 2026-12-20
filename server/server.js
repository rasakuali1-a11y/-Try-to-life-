import { WebSocketServer } from 'ws';

const PORT = process.env.PORT || 7777;
const wss = new WebSocketServer({ port: PORT });

wss.on('connection', (ws) => {
  ws.room = 'default';

  ws.on('message', (raw) => {
    let data;
    try {
      data = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (data.type === 'join' && data.room) {
      ws.room = String(data.room).trim().toLowerCase();
      return;
    }

    const targetRoom = String(data.room || ws.room || 'default').trim().toLowerCase();
    for (const client of wss.clients) {
      if (client !== ws && client.readyState === 1 && client.room === targetRoom) {
        client.send(JSON.stringify({ ...data, room: targetRoom }));
      }
    }
  });
});

console.log(`TRYTOLIFE relay running on ws://0.0.0.0:${PORT}`);
