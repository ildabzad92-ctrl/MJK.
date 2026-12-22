
const express = require("express");
const router = express.Router();
const {
  readData,
  updateData
} = require("../utils/database");

function requireLogin(req, res, next) {
  if (!req.session || !req.session.userId) {
    return res.status(401).json({
      error: "ابتدا وارد حساب کاربری شوید."
    });
  }

  next();
}

function canAccessChannel(user, channel, targetId) {
  if (channel === "global") return true;

  if (channel === "country") {
    return user.countryId === targetId;
  }

  if (channel === "tribe") {
    return user.tribeId === targetId;
  }

  if (channel === "un") {
    return ["owner", "un_manager"].includes(user.role);
  }

  return false;
}

// دریافت پیام‌های یک کانال
router.get("/", requireLogin, (req, res) => {
  try {
    const { channel = "global", targetId = null } = req.query;

    const users = readData("users.json");
    const user = users.find(
      item => item.id === req.session.userId
    );

    if (!user) {
      return res.status(404).json({
        error: "کاربر پیدا نشد."
      });
    }

    if (!canAccessChannel(user, channel, targetId)) {
      return res.status(403).json({
        error: "اجازه دسترسی به این کانال را ندارید."
      });
    }

    const chats = readData("chats.json");

    const messages = chats
      .filter(message =>
        message.channel === channel &&
        (message.targetId || null) === (targetId || null)
      )
      .slice(-100);

    res.json({ messages });

  } catch (error) {
    console.error("Chat read error:", error);

    res.status(500).json({
      error: "دریافت پیام‌ها ناموفق بود."
    });
  }
});

// ارسال پیام جدید
router.post("/", requireLogin, async (req, res) => {
  try {
    const { channel = "global", targetId = null, message } = req.body;

    if (typeof message !== "string" ||
        !message.trim() ||
        message.trim().length > 1000) {
      return res.status(400).json({
        error: "پیام باید بین ۱ تا ۱۰۰۰ کاراکتر باشد."
      });
    }

    const users = readData("users.json");
    const user = users.find(
      item => item.id === req.session.userId
    );

    if (!user) {
      return res.status(404).json({
        error: "کاربر پیدا نشد."
      });
    }

    if (!canAccessChannel(user, channel, targetId)) {
      return res.status(403).json({
        error: "اجازه ارسال پیام در این کانال را ندارید."
      });
    }

    const newMessage = {
      id: require("crypto").randomUUID(),
      userId: user.id,
      username: user.username,
      displayName: user.displayName || user.username,
      channel,
      targetId: targetId || null,
      message: message.trim(),
      createdAt: new Date().toISOString()
    };

    await updateData("chats.json", chats => {
      chats.push(newMessage);

      if (chats.length > 5000) {
        chats.splice(0, chats.length - 5000);
      }

      return chats;
    });

    res.status(201).json({
      success: true,
      message: newMessage
    });

  } catch (error) {
    console.error("Chat send error:", error);

    res.status(500).json({
      error: "ارسال پیام ناموفق بود."
    });
  }
});

module.exports = router;
