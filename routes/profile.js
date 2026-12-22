const express = require("express");
const { readData, updateData } = require("../utils/database");

const router = express.Router();

function requireLogin(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({
      message: "برای استفاده از این بخش وارد حساب شو."
    });
  }

  next();
}

// مشاهده پروفایل
router.get("/", (req, res) => {
  try {
    const users = readData("users.json");
    const user = users.find(item => item.id === req.session.userId);

    if (!user) {
      return res.status(404).json({
        message: "کاربر پیدا نشد."
      });
    }

    res.json({
      profile: {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        email: user.email,
        role: user.role,
        vip: user.vip,
        countryId: user.countryId,
        tribeId: user.tribeId,
        coins: user.coins,
        createdAt: user.createdAt,
        lastLogin: user.lastLogin
      }
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "دریافت پروفایل ناموفق بود."
    });
  }
});

// تغییر نام نمایشی
router.patch("/display-name", requireLogin, async (req, res) => {
  try {
    const displayName = String(req.body.displayName || "").trim();

    if (displayName.length < 2 || displayName.length > 40) {
      return res.status(400).json({
        message: "نام نمایشی باید بین ۲ تا ۴۰ کاراکتر باشد."
      });
    }

    let updatedUser = null;

    await updateData("users.json", users => {
      const user = users.find(
        item => item.id === req.session.userId
      );

      if (!user) return users;

      user.displayName = displayName;
      user.updatedAt = new Date().toISOString();

      updatedUser = {
        id: user.id,
        username: user.username,
        displayName: user.displayName
      };

      return users;
    });

    if (!updatedUser) {
      return res.status(404).json({
        message: "کاربر پیدا نشد."
      });
    }

    res.json({
      message: "نام نمایشی تغییر کرد.",
      profile: updatedUser
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "تغییر نام ناموفق بود."
    });
  }
});

// مشاهده پروفایل عمومی بازیکن
router.get("/:username", (req, res) => {
  try {
    const username = String(req.params.username).toLowerCase();

    const users = readData("users.json");

    const user = users.find(
      item => item.username === username
    );

    if (!user) {
      return res.status(404).json({
        message: "بازیکن پیدا نشد."
      });
    }

    res.json({
      profile: {
        username: user.username,
        displayName: user.displayName,
        countryId: user.countryId,
        tribeId: user.tribeId,
        role: user.role,
        vip: user.vip
      }
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "دریافت اطلاعات بازیکن ناموفق بود."
    });
  }
});

module.exports = router;
