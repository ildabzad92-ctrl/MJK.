
const express = require("express");
const crypto = require("crypto");
const { readData, updateData } = require("../utils/database");

const router = express.Router();

function requireLogin(req, res, next) {
  if (!req.session || !req.session.userId) {
    return res.status(401).json({ error: "ابتدا وارد حساب شوید." });
  }
  next();
}

function getUser(req) {
  return readData("users.json").find(
    user => user.id === req.session.userId
  );
}

function getUserCountry(userId) {
  return readData("countries.json").find(
    country => country.ownerId === userId
  );
}

function requireUNManager(req, res, next) {
  const user = getUser(req);

  if (!user || !["owner", "un_manager"].includes(user.role)) {
    return res.status(403).json({
      error: "فقط مدیر تأییدشده سازمان ملل می‌تواند این عملیات را انجام دهد."
    });
  }

  req.currentUser = user;
  next();
}

// مشاهده جلسات و بیانیه‌ها
router.get("/", requireLogin, (req, res) => {
  const data = readData("diplomacy.json");

  res.json({
    meetings: data.filter(item => item.type === "un_meeting"),
    statements: data.filter(item => item.type === "un_statement"),
    votes: data.filter(item => item.type === "un_vote")
  });
});

// ایجاد جلسه سازمان ملل
router.post("/meetings", requireLogin, requireUNManager, async (req, res) => {
  try {
    const { title, description } = req.body;

    if (!title || title.trim().length < 3 || title.length > 100) {
      return res.status(400).json({ error: "عنوان جلسه معتبر نیست." });
    }

    const meeting = {
      id: crypto.randomUUID(),
      type: "un_meeting",
      title: title.trim(),
      description: String(description || "").slice(0, 1000),
      creatorId: req.currentUser.id,
      invitedCountries: [],
      createdAt: new Date().toISOString()
    };

    await updateData("diplomacy.json", data => {
      data.push(meeting);
      return data;
    });

    res.status(201).json({
      message: "جلسه سازمان ملل ایجاد شد.",
      meeting
    });
  } catch {
    res.status(500).json({ error: "ایجاد جلسه ناموفق بود." });
  }
});

// دعوت یک کشور به جلسه
router.post("/meetings/:id/invite", requireLogin, requireUNManager, async (req, res) => {
  try {
    const { countryId } = req.body;

    if (!countryId) {
      return res.status(400).json({ error: "شناسه کشور الزامی است." });
    }

    const countries = readData("countries.json");
    const country = countries.find(item => item.id === countryId);

    if (!country) {
      return res.status(404).json({ error: "کشور پیدا نشد." });
    }

    let found = false;

    await updateData("diplomacy.json", data => {
      const meeting = data.find(
        item => item.id === req.params.id && item.type === "un_meeting"
      );

      if (!meeting) return data;

      found = true;

      if (!meeting.invitedCountries.includes(countryId)) {
        meeting.invitedCountries.push(countryId);
      }

      return data;
    });

    if (!found) {
      return res.status(404).json({ error: "جلسه پیدا نشد." });
    }

    res.json({ message: "کشور به جلسه دعوت شد." });
  } catch {
    res.status(500).json({ error: "دعوت کشور ناموفق بود." });
  }
});

// انتشار بیانیه رسمی
router.post("/statements", requireLogin, requireUNManager, async (req, res) => {
  try {
    const { title, content } = req.body;

    if (
      !title || title.trim().length < 3 ||
      !content || content.trim().length < 5 ||
      title.length > 100 || content.length > 3000
    ) {
      return res.status(400).json({ error: "اطلاعات بیانیه معتبر نیست." });
    }

    const statement = {
      id: crypto.randomUUID(),
      type: "un_statement",
      title: title.trim(),
      content: content.trim(),
      creatorId: req.currentUser.id,
      createdAt: new Date().toISOString()
    };

    await updateData("diplomacy.json", data => {
      data.push(statement);
      return data;
    });

    res.status(201).json({
      message: "بیانیه منتشر شد.",
      statement
    });
  } catch {
    res.status(500).json({ error: "انتشار بیانیه ناموفق بود." });
  }
});

// ایجاد رأی‌گیری
router.post("/votes", requireLogin, requireUNManager, async (req, res) => {
  try {
    const { title, options, meetingId } = req.body;

    if (
      !title || title.trim().length < 3 ||
      title.length > 150 ||
      !Array.isArray(options) ||
      options.length < 2 ||
      options.length > 5 ||
      options.some(option =>
        typeof option !== "string" ||
        option.trim().length < 1 ||
        option.length > 100
      )
    ) {
      return res.status(400).json({ error: "اطلاعات رأی‌گیری معتبر نیست." });
    }

    const vote = {
      id: crypto.randomUUID(),
      type: "un_vote",
      title: title.trim(),
      options: options.map(option => option.trim()),
      meetingId: meetingId || null,
      creatorId: req.currentUser.id,
      results: {},
      createdAt: new Date().toISOString()
    };

    await updateData("diplomacy.json", data => {
      data.push(vote);
      return data;
    });

    res.status(201).json({
      message: "رأی‌گیری ایجاد شد.",
      vote
    });
  } catch {
    res.status(500).json({ error: "ایجاد رأی‌گیری ناموفق بود." });
  }
});

// ثبت رأی کشور
router.post("/votes/:id/cast", requireLogin, async (req, res) => {
  try {
    const user = getUser(req);
    const country = getUserCountry(user.id);

    if (!country) {
      return res.status(403).json({ error: "ابتدا باید کشور داشته باشید." });
    }

    const { option } = req.body;
    let result = null;

    await updateData("diplomacy.json", data => {
      const vote = data.find(
        item => item.id === req.params.id && item.type === "un_vote"
      );

      if (!vote) return data;

      if (!vote.options.includes(option)) {
        result = "invalid";
        return data;
      }

      if (vote.results[country.id]) {
        result = "duplicate";
        return data;
      }

      vote.results[country.id] = option;
      result = "success";

      return data;
    });

    if (result === "invalid") {
      return res.status(400).json({ error: "گزینه انتخاب‌شده معتبر نیست." });
    }

    if (result === "duplicate") {
      return res.status(409).json({ error: "کشور شما قبلاً رأی داده است." });
    }

    if (!result) {
      return res.status(404).json({ error: "رأی‌گیری پیدا نشد." });
    }

    res.json({ message: "رأی شما ثبت شد." });
  } catch {
    res.status(500).json({ error: "ثبت رأی ناموفق بود." });
  }
});

module.exports = router;
