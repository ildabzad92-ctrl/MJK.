
const express = require("express");
const { readData, updateData } = require("../utils/database");

const router = express.Router();

function requireAdmin(req, res, next) {
  if (!req.session?.userId) {
    return res.status(401).json({ error: "ابتدا وارد حساب شوید." });
  }

  const user = readData("users.json").find(
    item => item.id === req.session.userId
  );

  if (!user || !["admin", "owner"].includes(user.role)) {
    return res.status(403).json({
      error: "شما اجازه دسترسی به پنل مدیریت را ندارید."
    });
  }

  req.admin = user;
  next();
}

// آمار کلی بازی
router.get("/dashboard", requireAdmin, (req, res) => {
  try {
    const users = readData("users.json");
    const countries = readData("countries.json");
    const tribes = readData("tribes.json");
    const transactions = readData("transactions.json");

    res.json({
      statistics: {
        totalUsers: users.length,
        totalCountries: countries.length,
        totalTribes: tribes.length,
        pendingTransactions: transactions.filter(
          item => item.status === "pending"
        ).length,
        bannedUsers: users.filter(
          user => user.status === "banned"
        ).length
      }
    });
  } catch {
    res.status(500).json({ error: "دریافت آمار ناموفق بود." });
  }
});

// مشاهده کاربران
router.get("/users", requireAdmin, (req, res) => {
  try {
    const users = readData("users.json");

    res.json({
      users: users.map(user => ({
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        role: user.role || "player",
        status: user.status || "active",
        createdAt: user.createdAt
      }))
    });
  } catch {
    res.status(500).json({ error: "دریافت کاربران ناموفق بود." });
  }
});

// مسدودسازی حساب
router.post("/users/:id/ban", requireAdmin, async (req, res) => {
  try {
    if (req.params.id === req.admin.id) {
      return res.status(400).json({
        error: "نمی‌توانید حساب خودتان را مسدود کنید."
      });
    }

    let found = false;

    await updateData("users.json", users => {
      const user = users.find(item => item.id === req.params.id);

      if (!user || user.role === "owner") return users;

      user.status = "banned";
      user.bannedAt = new Date().toISOString();
      found = true;

      return users;
    });

    if (!found) {
      return res.status(404).json({
        error: "کاربر پیدا نشد یا امکان مسدودسازی او وجود ندارد."
      });
    }

    res.json({ message: "حساب کاربری مسدود شد." });
  } catch {
    res.status(500).json({ error: "مسدودسازی ناموفق بود." });
  }
});

// رفع مسدودیت
router.post("/users/:id/unban", requireAdmin, async (req, res) => {
  try {
    let found = false;

    await updateData("users.json", users => {
      const user = users.find(item => item.id === req.params.id);

      if (!user || user.status !== "banned") return users;

      user.status = "active";
      delete user.bannedAt;
      found = true;

      return users;
    });

    if (!found) {
      return res.status(404).json({ error: "کاربر مسدودشده پیدا نشد." });
    }

    res.json({ message: "مسدودیت حساب برداشته شد." });
  } catch {
    res.status(500).json({ error: "رفع مسدودیت ناموفق بود." });
  }
});

// مشاهده تراکنش‌های در انتظار
router.get("/transactions", requireAdmin, (req, res) => {
  try {
    const transactions = readData("transactions.json")
      .filter(item => item.status === "pending")
      .map(item => ({
        id: item.id,
        userId: item.userId,
        productName: item.productName,
        amount: item.amount,
        currency: item.currency,
        createdAt: item.createdAt
      }));

    res.json({ transactions });
  } catch {
    res.status(500).json({ error: "دریافت تراکنش‌ها ناموفق بود." });
  }
});

module.exports = router;
