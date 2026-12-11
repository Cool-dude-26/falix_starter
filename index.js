import http from "node:http";

const PORT = process.env.PORT || 3000;

http.createServer((req, res) => {
  res.writeHead(302, { Location: "https://falixnodes.net/startserver" });
  res.end();
}).listen(PORT);
