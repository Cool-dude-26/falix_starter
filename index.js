import http from "node:http";

const PORT = process.env.PORT || 3000;
const FALIX_API_KEY = process.env.FALIX_API_KEY;
const FALIX_SERVER_ID = process.env.FALIX_SERVER_ID;
const API_BASE = "https://falixnodes.net";

const CHECK_INTERVAL_MS = 60_000; // Check every 60 seconds
const START_COOLDOWN_MS = 120_000; // Wait 2 minutes after a start request

let lastStartAttempt = 0;

// 1. HTTP server + /health endpoint for Render & uptime pingers
http.createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, uptime: process.uptime() }));
    return;
  }

  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("Falix Minecraft v2 watcher active\n");
}).listen(PORT, () => {
  console.log(`Health server listening on port ${PORT}`);
});

// 2. Poll Falix API v2 status & send start signal when offline
async function checkAndStartServer() {
  if (!FALIX_API_KEY || !FALIX_SERVER_ID) {
    console.error("Missing FALIX_API_KEY or FALIX_SERVER_ID environment variables.");
    return;
  }

  const headers = {
    Authorization: `Bearer ${FALIX_API_KEY}`,
    "Content-Type": "application/json",
    Accept: "application/json",
  };

  try {
    const statusRes = await fetch(`${API_BASE}/servers/${FALIX_SERVER_ID}/status`, {
      headers,
    });
    const statusJson = await statusRes.json();

    if (!statusRes.ok) {
      console.error(`Status check failed (${statusRes.status}):`, statusJson.error || statusJson);
      return;
    }

    // Falix v2 wraps successful responses in a top-level `data` object
    const serverData = statusJson.data || {};
    const state = (serverData.status || serverData.state || "").toLowerCase();
    console.log(`[${new Date().toISOString()}] Server state: ${state}`);

    if (state === "offline" || state === "stopped") {
      const now = Date.now();
      if (now - lastStartAttempt < START_COOLDOWN_MS) {
        console.log("Cooldown active, waiting for previous start request...");
        return;
      }

      lastStartAttempt = now;
      console.log("Server is offline. Sending start power signal...");

      const powerRes = await fetch(`${API_BASE}/servers/${FALIX_SERVER_ID}/power`, {
        method: "POST",
        headers,
        body: JSON.stringify({ signal: "start" }),
      });

      // 202 Accepted means Falix queued the start signal
      if (powerRes.status === 202 || powerRes.ok) {
        console.log(`Start signal accepted (HTTP ${powerRes.status}).`);
        return;
      }

      const powerJson = await powerRes.json().catch(() => ({}));
      const err = powerJson.error || {};

      // Free-plan servers may require browser verification before starting
      if (err.code === "verification_required" && err.action_url) {
        console.warn(`Verification required! Open this link to start: ${err.action_url}`);
      } else {
        console.error(`Start failed (${powerRes.status}):`, err.code || powerJson);
      }
    }
  } catch (err) {
    console.error("Watcher error:", err.message);
  }
}

checkAndStartServer();
setInterval(checkAndStartServer, CHECK_INTERVAL_MS);
