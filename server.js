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

const DATA_DIR =
  process.env.DATA_DIR ||
  (process.env.RENDER
    ? "/opt/render/project/data"
    : path.join(__dirname, "data"));

process.env.DATA_DIR = DATA_DIR;

// بررسی رمز نشست
if (
  process.env.NODE_ENV === "production" &&
  !process.env.SESSION_SECRET
) {
  throw new Error("SESSION_SECRET must be configured.");
}

const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  "mjk-local-development-secret";

// ایجاد پوشه اطلاعات بدون تغییر فایل‌های موجود
fs.mkdirSync(DATA_DIR, { recursive: true });

app.set("trust proxy", 1);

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

// سیستم نشست کاربران
const sessionMiddleware = session({
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 1000 * 60 * 60 * 24
  }
});

app.use(sessionMiddleware);

// وضعیت سرور
app.get("/api/status", (req, res) => {
  res.json({
    game: "MJK",
    name: "جهان قدرت‌ها",
    status: "online",
    version: "1.1.0",
    message: "سرور بازی فعال است"
  });
});

// =====================================
// تمام مسیرهای قبلی بازی
// =====================================

app.use("/api/auth", require("./routes/auth"));
app.use("/api/profile", require("./routes/profile"));
app.use("/api/countries", require("./routes/countries"));
app.use("/api/tribes", require("./routes/tribes"));
app.use("/api/economy", require("./routes/economy"));
app.use("/api/diplomacy", require("./routes/diplomacy"));
app.use("/api/un", require("./routes/united-nations"));
app.use("/api/chat", require("./routes/chat"));
app.use("/api/missions", require("./routes/missions"));
app.use("/api/trade", require("./routes/trade"));
app.use("/api/military", require("./routes/military"));
app.use("/api/store", require("./routes/store"));
app.use("/api/admin", require("./routes/admin"));
app.use("/api/owner", require("./routes/owner"));

// =====================================
// بازار جهانی نفت - بخش جدید
// =====================================

app.use("/api/oil", require("./routes/oil"));

// =====================================
// بخش جدید جنگ سه‌بعدی
// =====================================

app.use("/api/war", require("./routes/war"));

// فایل‌های سایت
app.use(express.static(path.join(__dirname, "public")));

// صفحه اصلی
app.get("/", (req, res) => {
  res.sendFile(
    path.join(__dirname, "public", "index.html")
  );
});

// خطای مسیر ناموجود
app.use((req, res) => {
  res.status(404).json({
    error: "مسیر موردنظر پیدا نشد."
  });
});

// =====================================
// اتصال Socket.IO
// =====================================

io.engine.use(sessionMiddleware);

io.on("connection", socket => {
  console.log("کاربر به سرور متصل شد:", socket.id);

  socket.on("disconnect", () => {
    console.log("اتصال کاربر قطع شد:", socket.id);
  });
});

// اجرای سرور
server.listen(PORT, "0.0.0.0", () => {
  console.log(`MJK server running on port ${PORT}`);
});
