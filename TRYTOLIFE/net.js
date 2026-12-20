const NetClient = (() => {
  let socket = null;
  let onPeer = null;

  function connect(ip, port, room, onStatus, peerCallback) {
    onPeer = peerCallback || null;
    if (!ip) {
      onStatus("Offline");
      return;
    }
    try {
      if (socket) socket.close();
      const url = `ws://${ip}:${port || 7777}?room=${encodeURIComponent(room || "RASAKU-1")}`;
      socket = new WebSocket(url);
      socket.onopen = () => onStatus("Connected");
      socket.onclose = () => onStatus("Disconnected");
      socket.onerror = () => onStatus("Error");
      socket.onmessage = (ev) => {
        if (!onPeer) return;
        try {
          const data = JSON.parse(ev.data);
          if (data && data.type === "pos") onPeer(data);
        } catch {}
      };
    } catch {
      onStatus("Unavailable");
    }
  }

  function sendPos(state) {
    if (!socket || socket.readyState !== WebSocket.OPEN) return;
    socket.send(JSON.stringify({
      type: "pos",
      room: state.net.room,
      x: state.x,
      y: state.y,
      level: state.level,
      zone: state.zone
    }));
  }

  return { connect, sendPos };
})();
