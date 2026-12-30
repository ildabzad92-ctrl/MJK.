const express = require("express");
const { readData, updateData } = require("../utils/database");

const router = express.Router();

function requireAdmin(req, res, next) {
  if (!req.session?.userId) {
    return res.status(401).json({
      error: "ابتدا وارد حساب شوید."
    });
  }

  try {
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
  } catch {
    return res.status(500).json({
      error: "بررسی دسترسی مدیریت ناموفق بود."
    });
  }
}

function calculateOilPrice(market) {
  const stock = Number(market.totalStock) || 0;

  const closedStraits = (market.straits || [])
    .filter(strait => strait.closed).length;

  const randomChange = Math.floor(Math.random() * 21) - 10;

  return Math.max(
    10,
    Math.round(100 + stock * 0.1 + closedStraits * 25 + randomChange)
  );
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
    res.status(500).json({
      error: "دریافت آمار ناموفق بود."
    });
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
    res.status(500).json({
      error: "دریافت کاربران ناموفق بود."
    });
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

    res.json({
      message: "حساب کاربری مسدود شد."
    });
  } catch {
    res.status(500).json({
      error: "مسدودسازی ناموفق بود."
    });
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
      return res.status(404).json({
        error: "کاربر مسدودشده پیدا نشد."
      });
    }

    res.json({
      message: "مسدودیت حساب برداشته شد."
    });
  } catch {
    res.status(500).json({
      error: "رفع مسدودیت ناموفق بود."
    });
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
    res.status(500).json({
      error: "دریافت تراکنش‌ها ناموفق بود."
    });
  }
});

// =====================================
// مدیریت بازار نفت
// =====================================

// مشاهده بازار نفت در پنل مدیریت
router.get("/oil", requireAdmin, (req, res) => {
  try {
    const market = readData("oil-market.json");

    res.json({
      price: market.price,
      totalStock: market.totalStock,
      straits: market.straits || [],
      transactions: (market.transactions || []).slice(-50),
      lastUpdated: market.lastUpdated
    });
  } catch {
    res.status(500).json({
      error: "دریافت بازار نفت ناموفق بود."
    });
  }
});

// افزودن تنگه جدید
router.post("/oil/straits", requireAdmin, async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const id = String(req.body.id || "").trim();

    if (name.length < 2 || name.length > 60) {
      return res.status(400).json({
        error: "نام تنگه باید بین ۲ تا ۶۰ حرف باشد."
      });
    }

    if (id && !/^[a-zA-Z0-9_-]{2,40}$/.test(id)) {
      return res.status(400).json({
        error: "شناسه تنگه معتبر نیست."
      });
    }

    let created = null;

    await updateData("oil-market.json", market => {
      if (!Array.isArray(market.straits)) {
        market.straits = [];
      }

      const straitId = id || require("crypto").randomUUID();

      if (market.straits.some(item => item.id === straitId)) {
        throw new Error("STRAIT_EXISTS");
      }

      created = {
        id: straitId,
        name,
        closed: false,
        createdAt: new Date().toISOString()
      };

      market.straits.push(created);
      market.price = calculateOilPrice(market);
      market.lastUpdated = new Date().toISOString();

      return market;
    });

    res.status(201).json({
      message: "تنگه جدید ثبت شد.",
      strait: created
    });
  } catch (error) {
    res.status(error.message === "STRAIT_EXISTS" ? 409 : 500).json({
      error: error.message === "STRAIT_EXISTS"
        ? "این شناسه تنگه قبلاً ثبت شده است."
        : "ثبت تنگه ناموفق بود."
    });
  }
});

// باز یا بسته کردن تنگه
router.patch("/oil/straits/:id", requireAdmin, async (req, res) => {
  try {
    if (typeof req.body.closed !== "boolean") {
      return res.status(400).json({
        error: "وضعیت تنگه باید true یا false باشد."
      });
    }

    let updated = null;

    await updateData("oil-market.json", market => {
      if (!Array.isArray(market.straits)) {
        market.straits = [];
      }

      const strait = market.straits.find(
        item => item.id === req.params.id
      );

      if (!strait) {
        throw new Error("STRAIT_NOT_FOUND");
      }

      strait.closed = req.body.closed;
      strait.updatedAt = new Date().toISOString();

      market.price = calculateOilPrice(market);
      market.lastUpdated = new Date().toISOString();

      updated = { ...strait };

      return market;
    });

    res.json({
      message: updated.closed
        ? "تنگه بسته شد و قیمت بازار به‌روزرسانی شد."
        : "تنگه باز شد و قیمت بازار به‌روزرسانی شد.",
      strait: updated
    });
  } catch (error) {
    res.status(error.message === "STRAIT_NOT_FOUND" ? 404 : 500).json({
      error: error.message === "STRAIT_NOT_FOUND"
        ? "تنگه پیدا نشد."
        : "تغییر وضعیت تنگه ناموفق بود."
    });
  }
});

// حذف تنگه
router.delete("/oil/straits/:id", requireAdmin, async (req, res) => {
  try {
    let removed = false;

    await updateData("oil-market.json", market => {
      if (!Array.isArray(market.straits)) {
        market.straits = [];
      }

      const oldLength = market.straits.length;

      market.straits = market.straits.filter(
        item => item.id !== req.params.id
      );

      removed = market.straits.length !== oldLength;

      if (removed) {
        market.price = calculateOilPrice(market);
        market.lastUpdated = new Date().toISOString();
      }

      return market;
    });

    if (!removed) {
      return res.status(404).json({
        error: "تنگه پیدا نشد."
      });
    }

    res.json({
      message: "تنگه حذف شد."
    });
  } catch {
    res.status(500).json({
      error: "حذف تنگه ناموفق بود."
    });
  }
});

module.exports = router;
