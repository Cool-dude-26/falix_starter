import http from "node:http";

const PORT = process.env.PORT || 3000;
const FALIX_API_KEY = process.env.FALIX_API_KEY;
const FALIX_SERVER_ID = process.env.FALIX_SERVER_ID;
const API_BASE = "https://falixnodes.net";

http.createServer(async (req, res) => {
  if (req.url === "/favicon.ico") {
    res.writeHead(204);
    res.end();
    return;
  }

  if (!FALIX_API_KEY || !FALIX_SERVER_ID) {
    res.writeHead(500, { "Content-Type": "text/plain" });
    res.end("Error: Missing FALIX_API_KEY or FALIX_SERVER_ID in Render settings.");
    return;
  }

  const headers = {
    Authorization: `Bearer ${FALIX_API_KEY}`,
    "Content-Type": "application/json",
    Accept: "application/json",
  };

  try {
    // 1. Check current server status
    const statusRes = await fetch(`${API_BASE}/servers/${FALIX_SERVER_ID}/status`, {
      headers,
    });
    const statusText = await statusRes.text();
    let statusJson;
    try {
      statusJson = JSON.parse(statusText);
    } catch {
      res.writeHead(502, { "Content-Type": "text/plain" });
      res.end(`Unexpected non-JSON response (HTTP ${statusRes.status}): ${statusText.slice(0, 200)}`);
      return;
    }

    if (!statusRes.ok) {
      res.writeHead(statusRes.status, { "Content-Type": "text/plain" });
      res.end(`Failed to check status: ${JSON.stringify(statusJson)}`);
      return;
    }

    const serverData = statusJson.data || {};
    const state = (serverData.status || serverData.state || "").toLowerCase();

    // 2. If already running or starting, let you know
    if (state === "online" || state === "running" || state === "starting") {
      res.writeHead(200, { "Content-Type": "text/plain" });
      res.end(`Server is already ${state}!`);
      return;
    }

    // 3. Otherwise, send the start command
    const powerRes = await fetch(`${API_BASE}/servers/${FALIX_SERVER_ID}/power`, {
      method: "POST",
      headers,
      body: JSON.stringify({ signal: "start" }),
    });

    if (powerRes.status === 202 || powerRes.ok) {
      res.writeHead(200, { "Content-Type": "text/plain" });
      res.end("Success! Start command sent to your Minecraft server.");
      return;
    }

    const powerText = await powerRes.text();
    let powerJson = {};
    try {
      powerJson = JSON.parse(powerText);
    } catch {}
    const err = powerJson.error || {};

    if (err.code === "verification_required" && err.action_url) {
      res.writeHead(302, { Location: err.action_url });
      res.end();
      return;
    }

    res.writeHead(powerRes.status, { "Content-Type": "text/plain" });
    res.end(`Start failed (${powerRes.status}): ${powerText.slice(0, 300)}`);
  } catch (err) {
    res.writeHead(500, { "Content-Type": "text/plain" });
    res.end(`Server error: ${err.message}`);
  }
}).listen(PORT, () => {
  console.log(`Listening on port ${PORT}`);
});
