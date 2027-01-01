const { createServer } = require("http");
const { parse } = require("url");
const next = require("next");

const dev = process.env.NODE_ENV !== "production";
const hostname = process.env.HOST || "0.0.0.0";
const port = parseInt(process.env.PORT || "8088", 10);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

// Bind the port immediately so readiness checks pass while Next.js compiles, but hold every
// request until Next.js is prepared: handling one earlier threw "prepare() must be called"
// and crashed the whole server.
const ready = app.prepare().then(() => {
  console.log("> Next.js ready");
});

const server = createServer(async (req, res) => {
  try {
    await ready;
    await handle(req, res, parse(req.url, true));
  } catch (err) {
    console.error(err);
    res.statusCode = 500;
    res.end("Internal Server Error");
  }
});

server.listen(port, hostname, () => {
  console.log(`> Listening on http://${hostname}:${port}`);
});
