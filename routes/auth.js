const express = require("express");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const { readData, updateData } = require("../utils/database");

const router = express.Router();

// حساب مالک اصلی بازی
const OWNER_USERNAME = "mjk";
const OWNER_PASSWORD = "mjk123456789";

function createId() {
  return crypto.randomUUID();
}

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function normalizeUsername(username) {
  return String(username || "").trim().toLowerCase();
}

function validatePassword(password) {
  return (
    typeof password === "string" &&
    password.length >= 10 &&
    password.length <= 128
  );
}

// ثبت‌نام بازیکنان
router.post("/register", async (req, res) => {
  try {
    const { username, displayName, email, password } = req.body;

    const cleanUsername = normalizeUsername(username);
    const cleanEmail = normalizeEmail(email);
    const cleanDisplayName = String(displayName || "").trim();

    if (cleanUsername === OWNER_USERNAME) {
      return res.status(403).json({
        message: "این نام کاربری رزرو شده است."
      });
    }

    if (!/^[a-z0-9_]{3,24}$/.test(cleanUsername)) {
      return res.status(400).json({
        message: "نام کاربری باید ۳ تا ۲۴ حرف انگلیسی، عدد یا _ باشد."
      });
    }

    if (cleanDisplayName.length < 2 || cleanDisplayName.length > 40) {
      return res.status(400).json({
        message: "نام نمایشی باید بین ۲ تا ۴۰ کاراکتر باشد."
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({
        message: "ایمیل معتبر نیست."
      });
    }

    if (!validatePassword(password)) {
      return res.status(400).json({
        message: "رمز عبور باید حداقل ۱۰ کاراکتر باشد."
      });
    }

    const users = readData("users.json");

    const exists = users.some(user =>
      user.username === cleanUsername ||
      user.email === cleanEmail
    );

    if (exists) {
      return res.status(409).json({
        message: "این نام کاربری یا ایمیل قبلاً ثبت شده است."
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = {
      id: createId(),
      username: cleanUsername,
      displayName: cleanDisplayName,
      email: cleanEmail,
      passwordHash,
      role: "player",
      vip: false,
      countryId: null,
      tribeId: null,
      coins: 1000,
      createdAt: new Date().toISOString(),
      lastLogin: null
    };

    await updateData("users.json", data => {
      if (data.some(item =>
        item.username === cleanUsername ||
        item.email === cleanEmail
      )) {
        throw new Error("ACCOUNT_EXISTS");
      }

      data.push(user);
      return data;
    });

    req.session.userId = user.id;

    await new Promise((resolve, reject) => {
      req.session.save(error => {
        if (error) reject(error);
        else resolve();
      });
    });

    return res.status(201).json({
      message: "ثبت‌نام موفق بود.",
      user: {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        role: user.role
      }
    });

  } catch (error) {
    console.error("Register error:", error.message);

    if (error.message === "ACCOUNT_EXISTS") {
      return res.status(409).json({
        message: "این حساب قبلاً ثبت شده است."
      });
    }

    return res.status(500).json({
      message: "خطا در ثبت‌نام."
    });
  }
});
// ورود کاربران و مالک اصلی
router.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;

    if (
      typeof username !== "string" ||
      typeof password !== "string" ||
      password.length > 128
    ) {
      return res.status(400).json({
        message: "اطلاعات ورود معتبر نیست."
      });
    }

    const identifier = normalizeUsername(username);
    let users = readData("users.json");
    let user;

    // ورود مالک اصلی
    if (identifier === OWNER_USERNAME) {
      if (password !== OWNER_PASSWORD) {
        return res.status(401).json({
          message: "نام کاربری یا رمز عبور اشتباه است."
        });
      }

      const passwordHash = await bcrypt.hash(
        OWNER_PASSWORD,
        12
      );

      await updateData("users.json", data => {
        let owner = data.find(
          item => item.username === OWNER_USERNAME
        );

        if (!owner) {
          owner = {
            id: createId(),
            username: OWNER_USERNAME,
            displayName: "MJK",
            email: "mjk-owner@local.invalid",
            passwordHash,
            role: "owner",
            vip: true,
            countryId: null,
            tribeId: null,
            coins: 1000000,
            createdAt: new Date().toISOString(),
            lastLogin: null
          };

          data.push(owner);
        } else {
          owner.role = "owner";
          owner.passwordHash = passwordHash;
          owner.displayName = "MJK";
          owner.vip = true;
        }

        owner.lastLogin = new Date().toISOString();
        return data;
      });

      users = readData("users.json");

      user = users.find(
        item => item.username === OWNER_USERNAME
      );

    } else {
      user = users.find(item =>
        item.username === identifier ||
        item.email === normalizeEmail(username)
      );

      if (!user) {
        return res.status(401).json({
          message: "نام کاربری یا رمز عبور اشتباه است."
        });
      }

      const validPassword = await bcrypt.compare(
        password,
        user.passwordHash
      );

      if (!validPassword) {
        return res.status(401).json({
          message: "نام کاربری یا رمز عبور اشتباه است."
        });
      }

      await updateData("users.json", data => {
        const target = data.find(item => item.id === user.id);

        if (target) {
          target.lastLogin = new Date().toISOString();
        }

        return data;
      });
    }

    // ساخت نشست جدید
    await new Promise((resolve, reject) => {
      req.session.regenerate(error => {
        if (error) reject(error);
        else resolve();
      });
    });

    req.session.userId = user.id;

    await new Promise((resolve, reject) => {
      req.session.save(error => {
        if (error) reject(error);
        else resolve();
      });
    });

    return res.json({
      message: "ورود موفق بود.",
      user: {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        role: user.role,
        vip: user.vip
      }
    });

  } catch (error) {
    console.error("Login error:", error.message);

    return res.status(500).json({
      message: "خطا در ورود."
    });
  }
});

// اطلاعات کاربر واردشده
router.get("/me", (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({
      message: "ابتدا وارد حساب شو."
    });
  }

  const users = readData("users.json");
  const user = users.find(item => item.id === req.session.userId);

  if (!user) {
    return res.status(401).json({
      message: "حساب کاربری پیدا نشد."
    });
  }

  return res.json({
    user: {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      role: user.role,
      vip: user.vip,
      countryId: user.countryId,
      tribeId: user.tribeId,
      coins: user.coins
    }
  });
});

// خروج
router.post("/logout", (req, res) => {
  req.session.destroy(error => {
    if (error) {
      return res.status(500).json({
        message: "خروج ناموفق بود."
      });
    }

    res.clearCookie("connect.sid");

    return res.json({
      message: "با موفقیت خارج شدی."
    });
  });
});

module.exports = router;
