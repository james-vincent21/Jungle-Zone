// Custom Next.js server with Socket.IO for realtime notifications.
// Run with `npm run dev` / `npm start`. Needs a long-running Node host
// (VPS, Render, Railway…). On serverless hosts the client falls back to polling.
const { createServer } = require("http");
const { loadEnvConfig } = require("@next/env");

const dev = process.env.NODE_ENV !== "production";
loadEnvConfig(process.cwd(), dev);

const next = require("next");
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const { getToken } = require("next-auth/jwt");

const port = Number(process.env.PORT) || 3000;
const hostname = process.env.HOSTNAME || "localhost";
const app = next({ dev, hostname, port, turbopack: dev });
const handle = app.getRequestHandler();

const SECRET = process.env.JWT_SECRET || process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
const normalizeRole = (role) => (role === "sitter" || role === "babySitter" ? "babysitter" : role);

const parseCookies = (header = "") =>
  Object.fromEntries(
    header
      .split(";")
      .map((part) => part.trim().split("="))
      .filter(([k]) => k)
      .map(([k, ...v]) => [k, decodeURIComponent(v.join("="))]),
  );

// Identify the user from the same cookies the site uses (custom JWT or next-auth).
async function authenticate(req) {
  const cookies = parseCookies(req.headers.cookie || "");
  if (cookies.token) {
    try {
      const decoded = jwt.verify(cookies.token, SECRET);
      if (decoded?.id) return { id: String(decoded.id), role: normalizeRole(decoded.role || "parent") };
    } catch {}
  }
  try {
    const token = await getToken({ req: { headers: req.headers, cookies }, secret: SECRET });
    if (token?.id || token?.sub) return { id: String(token.id || token.sub), role: normalizeRole(token.role || "parent") };
  } catch {}
  return null;
}

app.prepare().then(() => {
  const httpServer = createServer((req, res) => handle(req, res));

  const io = new Server(httpServer, {
    path: "/socket.io",
    cors: { origin: false },
  });

  io.use(async (socket, nextFn) => {
    const user = await authenticate(socket.request);
    if (!user) return nextFn(new Error("unauthorised"));
    socket.data.user = user;
    nextFn();
  });

  io.on("connection", (socket) => {
    const { id, role } = socket.data.user;
    socket.join(`user:${id}`);
    socket.join(`role:${role}`);
  });

  // Route handlers run in this same process and emit through this global.
  globalThis.__junglezoneIO = io;

  httpServer.listen(port, () => {
    console.log(`> Ready on http://${hostname}:${port} (socket.io enabled)`);
  });
});
