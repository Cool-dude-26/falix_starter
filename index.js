import http from "node:http";

const PORT = process.env.PORT || 3000;

http.createServer((req, res) => {
  res.writeHead(302, { Location: "https://falixnodes.net" });
  res.end();
}).listen(PORT, () => {
  console.log(`Redirecting visitors to Falix start page on port ${PORT}`);
});
