const express = require("express");
const session = require("express-session");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const fs = require("fs");
const path = require("path");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");

app.use(helmet({
  contentSecurityPolicy: false
}));

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false
}));

app.use(session({
  secret: process.env.SESSION_SECRET || "change-this-secret-before-production",
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 1000 * 60 * 60 * 24
  }
}));

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const dataFiles = [
  "users.json",
  "countries.json",
  "tribes.json",
  "economy.json",
  "missions.json",
  "chats.json",
  "diplomacy.json",
  "world.json",
  "ships.json",
  "store.json",
  "transactions.json",
  "security.json"
];

for (const file of dataFiles) {
  const filePath = path.join(DATA_DIR, file);

  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, "[]", "utf8");
  }
}

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.get("/api/status", (req, res) => {
  res.json({
    game: "MJK",
    status: "online",
    version: "1.0.0",
    message: "سرور بازی MJK فعال است"
  });
});

app.use(express.static(path.join(__dirname, "public")));

io.on("connection", (socket) => {
  console.log("کاربر متصل شد:", socket.id);

  socket.on("disconnect", () => {
    console.log("کاربر قطع شد:", socket.id);
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`MJK server running on port ${PORT}`);
});
