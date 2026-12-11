import http from "node:http";

const PORT = process.env.PORT || 3000;
const FALIX_API_KEY = process.env.FALIX_API_KEY;
const FALIX_SERVER_ID = process.env.FALIX_SERVER_ID;
const CHECK_INTERVAL_MS = 60_000; // Check every 60 seconds
const START_COOLDOWN_MS = 120_000; // Wait 2 minutes after sending a start request

let lastStartAttempt = 0;

// 1. Minimal HTTP server required by Render Web Services
http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("Falix watcher running\n");
}).listen(PORT, () => {
  console.log(`Health server listening on port ${PORT}`);
});

// 2. Check Falix server status & trigger start when offline
async function checkAndStartServer() {
  if (!FALIX_API_KEY || !FALIX_SERVER_ID) {
    console.error("Missing FALIX_API_KEY or FALIX_SERVER_ID environment variables.");
    return;
  }

  try {
    // Verify exact endpoint path in the Falix API reference
    const statusRes = await fetch(
      `https://falixnodes.net{FALIX_SERVER_ID}/status`,
      {
        headers: {
          Authorization: `Bearer ${FALIX_API_KEY}`,
          Accept: "application/json",
        },
      }
    );

    if (!statusRes.ok) {
      console.error(`Status check failed: ${statusRes.status}`);
      return;
    }

    const data = await statusRes.json();
    const state = (data.status || data.state || "").toLowerCase();
    console.log(`[${new Date().toISOString()}] Server state: ${state}`);

    if (state === "offline" || state === "stopped") {
      const now = Date.now();
      if (now - lastStartAttempt < START_COOLDOWN_MS) {
        console.log("Cooldown active, waiting for previous start request...");
        return;
      }

      lastStartAttempt = now;
      console.log("Server is offline. Sending start command...");

      // Replace with the exact power/start action path from your Falix API docs
      const startRes = await fetch(
        `https://falixnodes.net{FALIX_SERVER_ID}/power`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${FALIX_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ action: "start" }),
        }
      );

      console.log(`Start request response: ${startRes.status}`);
    }
  } catch (err) {
    console.error("Watcher error:", err.message);
  }
}

checkAndStartServer();
setInterval(checkAndStartServer, CHECK_INTERVAL_MS);
