
const express = require("express");
const { readData, updateData } = require("../utils/database");

const router = express.Router();

function requireOwner(req, res, next) {
  if (!req.session?.userId) {
    return res.status(401).json({ error: "ابتدا وارد حساب شوید." });
  }

  const user = readData("users.json").find(
    item => item.id === req.session.userId
  );

  if (!user || user.role !== "owner") {
    return res.status(403).json({
      error: "فقط مالک اصلی بازی به این بخش دسترسی دارد."
    });
  }

  req.owner = user;
  next();
}

// آمار کامل بازی
router.get("/dashboard", requireOwner, (req, res) => {
  try {
    const users = readData("users.json");
    const countries = readData("countries.json");
    const tribes = readData("tribes.json");
    const transactions = readData("transactions.json");

    res.json({
      owner: req.owner.username,
      statistics: {
        users: users.length,
        countries: countries.length,
        tribes: tribes.length,
        transactions: transactions.length,
        pendingPayments: transactions.filter(
          item => item.status === "pending"
        ).length
      }
    });
  } catch {
    res.status(500).json({ error: "دریافت آمار ناموفق بود." });
  }
});

// مشاهده مدیران
router.get("/managers", requireOwner, (req, res) => {
  try {
    const managers = readData("users.json")
      .filter(user =>
        ["owner", "admin", "un_manager"].includes(user.role)
      )
      .map(user => ({
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        role: user.role
      }));

    res.json({ managers });
  } catch {
    res.status(500).json({ error: "دریافت مدیران ناموفق بود." });
  }
});

// تغییر نقش مدیریتی
router.post("/roles/:id", requireOwner, async (req, res) => {
  try {
    const { role } = req.body;
    const allowedRoles = ["player", "admin", "un_manager"];

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({ error: "نقش انتخاب‌شده معتبر نیست." });
    }

    if (req.params.id === req.owner.id) {
      return res.status(400).json({
        error: "تغییر نقش مالک اصلی از این مسیر مجاز نیست."
      });
    }

    let found = false;

    await updateData("users.json", users => {
      const user = users.find(item => item.id === req.params.id);

      if (!user || user.role === "owner") return users;

      user.role = role;
      found = true;

      return users;
    });

    if (!found) {
      return res.status(404).json({ error: "کاربر پیدا نشد." });
    }

    res.json({
      message: "نقش کاربر با موفقیت تغییر کرد.",
      role
    });
  } catch {
    res.status(500).json({ error: "تغییر نقش ناموفق بود." });
  }
});

// مشاهده تمام تراکنش‌ها
router.get("/transactions", requireOwner, (req, res) => {
  try {
    res.json({
      transactions: readData("transactions.json")
    });
  } catch {
    res.status(500).json({ error: "دریافت تراکنش‌ها ناموفق بود." });
  }
});

module.exports = router;
