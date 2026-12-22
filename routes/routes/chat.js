
const express = require("express");
const crypto = require("crypto");
const {
  readData,
  updateData
} = require("../utils/database");

const router = express.Router();

function requireLogin(req, res, next) {
  if (!req.session?.userId) {
    return res.status(401).json({
      error: "ابتدا وارد حساب خود شوید."
    });
  }

  next();
}

function getUser(userId) {
  return readData("users.json").find(
    user => user.id === userId
  );
}

function getCountry(userId) {
  return readData("countries.json").find(
    country => country.ownerId === userId
  );
}

function getTribe(userId) {
  return readData("tribes.json").find(
    tribe =>
      tribe.ownerId === userId ||
      (Array.isArray(tribe.members) &&
        tribe.members.includes(userId))
  );
}

function canAccessChannel(user, channel) {
  if (channel === "public") return true;

  if (channel === "country") {
    return Boolean(getCountry(user.id));
  }

  if (channel === "tribe") {
    return Boolean(getTribe(user.id));
  }

  if (channel === "un") {
    return ["owner", "un_manager"].includes(user.role);
  }

  return false;
}

// دریافت پیام‌های یک کانال
router.get("/:channel", requireLogin, (req, res) => {
  try {
    const user = getUser(req.session.userId);
    const channel = req.params.channel;

    if (!user) {
      return res.status(401).json({
        error: "حساب کاربری معتبر نیست."
      });
    }

    if (!canAccessChannel(user, channel)) {
      return res.status(403).json({
        error: "اجازه دسترسی به این کانال را ندارید."
      });
    }

    const messages = readData("chats.json");

    const filtered = messages
      .filter(message => message.channel === channel)
      .slice(-100)
      .map(message => ({
        id: message.id,
        senderId: message.senderId,
        senderName: message.senderName,
        content: message.content,
        createdAt: message.createdAt
      }));

    res.json({
      channel,
      messages: filtered
    });
  } catch {
    res.status(500).json({
      error: "دریافت پیام‌ها ناموفق بود."
    });
  }
});

// ارسال پیام
router.post("/:channel", requireLogin, async (req, res) => {
  try {
    const user = getUser(req.session.userId);
    const channel = req.params.channel;

    if (!user) {
      return res.status(401).json({
        error: "حساب کاربری معتبر نیست."
      });
    }

    if (!canAccessChannel(user, channel)) {
      return res.status(403).json({
        error: "اجازه ارسال پیام در این کانال را ندارید."
      });
    }

    const content = req.body.content;

    if (
      typeof content !== "string" ||
      content.trim().length < 1 ||
      content.length > 1000
    ) {
      return res.status(400).json({
        error: "متن پیام باید بین ۱ تا ۱۰۰۰ نویسه باشد."
      });
    }

    const message = {
      id: crypto.randomUUID(),
      channel,
      senderId: user.id,
      senderName: user.displayName || user.username,
      content: content.trim(),
      createdAt: new Date().toISOString()
    };

    await updateData("chats.json", messages => {
      messages.push(message);

      // نگهداری حداکثر ۵۰۰۰ پیام
      if (messages.length > 5000) {
        messages.splice(0, messages.length - 5000);
      }

      return messages;
    });

    res.status(201).json({
      message: "پیام ارسال شد.",
      data: message
    });
  } catch {
    res.status(500).json({
      error: "ارسال پیام ناموفق بود."
    });
  }
});

module.exports = router;
