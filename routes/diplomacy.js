const express = require("express");
const crypto = require("crypto");
const { readData, updateData } = require("../utils/database");

const router = express.Router();

function requireLogin(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({
      message: "ابتدا وارد حساب شو."
    });
  }
  next();
}

function getCountry(userId) {
  const users = readData("users.json");
  const countries = readData("countries.json");

  const user = users.find(item => item.id === userId);
  if (!user || !user.countryId) return null;

  return countries.find(
    item => item.id === user.countryId &&
            item.ownerId === userId
  );
}

// مشاهده روابط دیپلماتیک کشور
router.get("/", requireLogin, (req, res) => {
  try {
    const country = getCountry(req.session.userId);

    if (!country) {
      return res.status(400).json({
        message: "ابتدا کشور خود را انتخاب کن."
      });
    }

    const records = readData("diplomacy.json");

    res.json({
      relations: records.filter(
        item =>
          item.fromCountryId === country.id ||
          item.toCountryId === country.id
      )
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "دریافت روابط ناموفق بود."
    });
  }
});

// ارسال درخواست اتحاد
router.post("/alliance", requireLogin, async (req, res) => {
  try {
    const myCountry = getCountry(req.session.userId);
    const targetId = req.body.targetCountryId;

    if (!myCountry) {
      return res.status(400).json({
        message: "ابتدا کشور خود را انتخاب کن."
      });
    }

    if (
      typeof targetId !== "string" ||
      targetId === myCountry.id
    ) {
      return res.status(400).json({
        message: "کشور مقصد معتبر نیست."
      });
    }

    const countries = readData("countries.json");
    const target = countries.find(item => item.id === targetId);

    if (!target || !target.ownerId) {
      return res.status(404).json({
        message: "کشور مقصد هنوز بازیکن ندارد."
      });
    }

    let created = null;

    await updateData("diplomacy.json", records => {
      const exists = records.some(item =>
        item.type === "alliance" &&
        item.status === "pending" &&
        (
          (item.fromCountryId === myCountry.id &&
           item.toCountryId === targetId) ||
          (item.fromCountryId === targetId &&
           item.toCountryId === myCountry.id)
        )
      );

      if (exists) {
        throw new Error("REQUEST_EXISTS");
      }

      created = {
        id: crypto.randomUUID(),
        type: "alliance",
        fromCountryId: myCountry.id,
        toCountryId: targetId,
        status: "pending",
        createdAt: new Date().toISOString()
      };

      records.push(created);
      return records;
    });

    res.status(201).json({
      message: "درخواست اتحاد ارسال شد.",
      request: created
    });

  } catch (error) {
    if (error.message === "REQUEST_EXISTS") {
      return res.status(409).json({
        message: "درخواست مشابهی وجود دارد."
      });
    }

    console.error(error);
    res.status(500).json({
      message: "ارسال درخواست ناموفق بود."
    });
  }
});

// پاسخ به درخواست اتحاد
router.post("/alliance/:id/respond", requireLogin, async (req, res) => {
  try {
    const myCountry = getCountry(req.session.userId);
    const accepted = req.body.accepted;

    if (!myCountry) {
      return res.status(400).json({
        message: "ابتدا کشور خود را انتخاب کن."
      });
    }

    if (typeof accepted !== "boolean") {
      return res.status(400).json({
        message: "پاسخ معتبر نیست."
      });
    }

    let updated = false;

    await updateData("diplomacy.json", records => {
      const request = records.find(
        item =>
          item.id === req.params.id &&
          item.type === "alliance" &&
          item.toCountryId === myCountry.id &&
          item.status === "pending"
      );

      if (!request) {
        throw new Error("REQUEST_NOT_FOUND");
      }

      request.status = accepted ? "accepted" : "rejected";
      request.respondedAt = new Date().toISOString();

      updated = true;
      return records;
    });

    res.json({
      message: accepted
        ? "اتحاد پذیرفته شد."
        : "درخواست اتحاد رد شد."
    });

  } catch (error) {
    if (error.message === "REQUEST_NOT_FOUND") {
      return res.status(404).json({
        message: "درخواست معتبر پیدا نشد."
      });
    }

    console.error(error);
    res.status(500).json({
      message: "ثبت پاسخ ناموفق بود."
    });
  }
});

// پیشنهاد پیمان صلح
router.post("/peace", requireLogin, async (req, res) => {
  try {
    const myCountry = getCountry(req.session.userId);
    const targetId = req.body.targetCountryId;

    if (!myCountry || typeof targetId !== "string") {
      return res.status(400).json({
        message: "اطلاعات کشور معتبر نیست."
      });
    }

    if (targetId === myCountry.id) {
      return res.status(400).json({
        message: "نمی‌توان با کشور خود پیمان بست."
      });
    }

    const countries = readData("countries.json");
    const target = countries.find(item => item.id === targetId);

    if (!target || !target.ownerId) {
      return res.status(404).json({
        message: "کشور مقصد پیدا نشد."
      });
    }

    const record = {
      id: crypto.randomUUID(),
      type: "peace",
      fromCountryId: myCountry.id,
      toCountryId: targetId,
      status: "pending",
      createdAt: new Date().toISOString()
    };

    await updateData("diplomacy.json", records => {
      records.push(record);
      return records;
    });

    res.status(201).json({
      message: "پیشنهاد پیمان صلح ارسال شد.",
      proposal: record
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "ارسال پیشنهاد صلح ناموفق بود."
    });
  }
});

module.exports = router;
