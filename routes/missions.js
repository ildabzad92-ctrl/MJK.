
const express = require("express");
const crypto = require("crypto");
const { readData, updateData } = require("../utils/database");

const router = express.Router();

function requireLogin(req, res, next) {
  if (!req.session?.userId) {
    return res.status(401).json({ error: "ابتدا وارد حساب شوید." });
  }
  next();
}

function getUser(userId) {
  return readData("users.json").find(user => user.id === userId);
}

// مشاهده مأموریت‌ها
router.get("/", requireLogin, (req, res) => {
  try {
    const missions = readData("missions.json");

    res.json({
      missions: missions.map(mission => ({
        id: mission.id,
        title: mission.title,
        description: mission.description,
        reward: mission.reward,
        type: mission.type,
        status: mission.status || "available"
      }))
    });
  } catch {
    res.status(500).json({ error: "دریافت مأموریت‌ها ناموفق بود." });
  }
});

// ایجاد مأموریت برای بازیکن
router.post("/start/:id", requireLogin, async (req, res) => {
  try {
    const missions = readData("missions.json");
    const mission = missions.find(item => item.id === req.params.id);

    if (!mission) {
      return res.status(404).json({ error: "مأموریت پیدا نشد." });
    }

    const user = getUser(req.session.userId);

    if (!user) {
      return res.status(404).json({ error: "کاربر پیدا نشد." });
    }

    const activeMissions = Array.isArray(user.activeMissions)
      ? user.activeMissions
      : [];

    if (activeMissions.some(item => item.missionId === mission.id)) {
      return res.status(409).json({ error: "این مأموریت قبلاً دریافت شده است." });
    }

    await updateData("users.json", users => {
      const currentUser = users.find(item => item.id === user.id);

      if (!currentUser) return users;

      if (!Array.isArray(currentUser.activeMissions)) {
        currentUser.activeMissions = [];
      }

      currentUser.activeMissions.push({
        missionId: mission.id,
        status: "active",
        startedAt: new Date().toISOString()
      });

      return users;
    });

    res.json({ message: "مأموریت دریافت شد." });
  } catch {
    res.status(500).json({ error: "دریافت مأموریت ناموفق بود." });
  }
});

// تکمیل مأموریت و دریافت پاداش
router.post("/complete/:id", requireLogin, async (req, res) => {
  try {
    const mission = readData("missions.json").find(
      item => item.id === req.params.id
    );

    if (!mission) {
      return res.status(404).json({ error: "مأموریت پیدا نشد." });
    }

    if (!Number.isSafeInteger(mission.reward) || mission.reward < 0) {
      return res.status(400).json({ error: "پاداش مأموریت معتبر نیست." });
    }

    let result = "not_found";

    await updateData("users.json", users => {
      const user = users.find(item => item.id === req.session.userId);

      if (!user) return users;

      if (!Array.isArray(user.activeMissions)) {
        user.activeMissions = [];
      }

      const active = user.activeMissions.find(
        item => item.missionId === mission.id && item.status === "active"
      );

      if (!active) {
        result = "not_active";
        return users;
      }

      if (!user.economy) user.economy = {};
      if (!Number.isSafeInteger(user.economy.coins)) {
        user.economy.coins = 0;
      }

      if (user.economy.coins + mission.reward > Number.MAX_SAFE_INTEGER) {
        result = "overflow";
        return users;
      }

      user.economy.coins += mission.reward;
      active.status = "completed";
      active.completedAt = new Date().toISOString();

      result = "success";
      return users;
    });

    if (result === "not_found") {
      return res.status(404).json({ error: "کاربر پیدا نشد." });
    }

    if (result === "not_active") {
      return res.status(409).json({ error: "مأموریت فعال پیدا نشد." });
    }

    if (result === "overflow") {
      return res.status(400).json({ error: "مقدار پاداش بیش از حد مجاز است." });
    }

    res.json({
      message: "مأموریت تکمیل شد.",
      reward: mission.reward
    });
  } catch {
    res.status(500).json({ error: "تکمیل مأموریت ناموفق بود." });
  }
});

module.exports = router;
