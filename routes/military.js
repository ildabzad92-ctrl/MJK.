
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

function getCountry(userId) {
  return readData("countries.json").find(
    country => country.ownerId === userId
  );
}

const UNIT_TYPES = {
  infantry: "نیروی زمینی",
  navy: "نیروی دریایی",
  airforce: "نیروی هوایی",
  defense: "دفاع کشور"
};

// مشاهده وضعیت نظامی
router.get("/", requireLogin, (req, res) => {
  try {
    const country = getCountry(req.session.userId);

    if (!country) {
      return res.status(403).json({ error: "ابتدا کشور انتخاب کنید." });
    }

    const records = readData("world.json");
    const military = records.find(
      item => item.type === "military" &&
        item.countryId === country.id
    );

    res.json({
      countryId: country.id,
      military: military || {
        units: [],
        defenseLevel: 0,
        readiness: 0
      }
    });
  } catch {
    res.status(500).json({ error: "دریافت اطلاعات نظامی ناموفق بود." });
  }
});

// آموزش نیروهای بازی
router.post("/training", requireLogin, async (req, res) => {
  try {
    const country = getCountry(req.session.userId);
    const { unitType, amount } = req.body;

    if (!country) {
      return res.status(403).json({ error: "کشور شما مشخص نیست." });
    }

    if (
      !Object.prototype.hasOwnProperty.call(UNIT_TYPES, unitType) ||
      !Number.isSafeInteger(amount) ||
      amount < 1 ||
      amount > 100
    ) {
      return res.status(400).json({ error: "اطلاعات آموزش معتبر نیست." });
    }

    const training = {
      id: crypto.randomUUID(),
      type: "military_training",
      countryId: country.id,
      unitType,
      amount,
      status: "completed",
      createdAt: new Date().toISOString()
    };

    await updateData("world.json", data => {
      data.push(training);
      return data;
    });

    res.status(201).json({
      message: "آموزش نیروها ثبت شد.",
      training
    });
  } catch {
    res.status(500).json({ error: "آموزش نیروها ناموفق بود." });
  }
});

// ثبت تعمیر و نگهداری تجهیزات بازی
router.post("/maintenance", requireLogin, async (req, res) => {
  try {
    const country = getCountry(req.session.userId);

    if (!country) {
      return res.status(403).json({ error: "کشور شما مشخص نیست." });
    }

    const record = {
      id: crypto.randomUUID(),
      type: "military_maintenance",
      countryId: country.id,
      status: "registered",
      createdAt: new Date().toISOString()
    };

    await updateData("world.json", data => {
      data.push(record);
      return data;
    });

    res.status(201).json({
      message: "درخواست نگهداری تجهیزات ثبت شد.",
      record
    });
  } catch {
    res.status(500).json({ error: "ثبت درخواست ناموفق بود." });
  }
});

// ثبت عملیات انتزاعی بازی
router.post("/operations", requireLogin, async (req, res) => {
  try {
    const country = getCountry(req.session.userId);
    const { operationName, targetCountryId } = req.body;

    if (!country) {
      return res.status(403).json({ error: "کشور شما مشخص نیست." });
    }

    if (
      typeof operationName !== "string" ||
      operationName.trim().length < 3 ||
      operationName.length > 80 ||
      typeof targetCountryId !== "string" ||
      targetCountryId === country.id
    ) {
      return res.status(400).json({ error: "اطلاعات عملیات معتبر نیست." });
    }

    const target = readData("countries.json").find(
      item => item.id === targetCountryId
    );

    if (!target) {
      return res.status(404).json({ error: "کشور هدف پیدا نشد." });
    }

    const operation = {
      id: crypto.randomUUID(),
      type: "military_operation",
      countryId: country.id,
      targetCountryId,
      operationName: operationName.trim(),
      status: "pending",
      createdAt: new Date().toISOString()
    };

    await updateData("world.json", data => {
      data.push(operation);
      return data;
    });

    res.status(201).json({
      message: "عملیات بازی ثبت شد.",
      operation
    });
  } catch {
    res.status(500).json({ error: "ثبت عملیات ناموفق بود." });
  }
});

module.exports = router;
