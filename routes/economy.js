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

function getPlayerCountry(userId) {
  const users = readData("users.json");
  const countries = readData("countries.json");

  const user = users.find(item => item.id === userId);

  if (!user || !user.countryId) return null;

  const country = countries.find(
    item => item.id === user.countryId
  );

  if (!country || country.ownerId !== userId) return null;

  return country;
}

// اطلاعات اقتصادی کشور
router.get("/", requireLogin, (req, res) => {
  try {
    const country = getPlayerCountry(req.session.userId);

    if (!country) {
      return res.status(400).json({
        message: "ابتدا کشور خود را انتخاب کن."
      });
    }

    const economy = readData("economy.json");

    const data = economy.find(
      item => item.countryId === country.id
    ) || {
      countryId: country.id,
      treasury: 10000,
      income: 0,
      expenses: 0,
      factories: [],
      resources: {},
      taxRate: 10
    };

    res.json({ economy: data });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "دریافت اطلاعات اقتصادی ناموفق بود."
    });
  }
});

// ساخت کارخانه
router.post("/factories", requireLogin, async (req, res) => {
  try {
    const country = getPlayerCountry(req.session.userId);

    if (!country) {
      return res.status(400).json({
        message: "ابتدا کشور خود را انتخاب کن."
      });
    }

    const { name, type } = req.body;

    const allowedTypes = [
      "steel",
      "food",
      "electronics",
      "vehicles",
      "energy",
      "textile"
    ];

    if (
      typeof name !== "string" ||
      name.trim().length < 2 ||
      name.trim().length > 40 ||
      !allowedTypes.includes(type)
    ) {
      return res.status(400).json({
        message: "اطلاعات کارخانه معتبر نیست."
      });
    }

    const costs = {
      steel: 3000,
      food: 1500,
      electronics: 5000,
      vehicles: 6000,
      energy: 4000,
      textile: 2000
    };

    const cost = costs[type];

    let createdFactory = null;

    await updateData("economy.json", economy => {
      let data = economy.find(
        item => item.countryId === country.id
      );

      if (!data) {
        data = {
          countryId: country.id,
          treasury: 10000,
          income: 0,
          expenses: 0,
          factories: [],
          resources: {},
          taxRate: 10
        };

        economy.push(data);
      }

      if (!Array.isArray(data.factories)) {
        data.factories = [];
      }

      if (typeof data.treasury !== "number" || data.treasury < cost) {
        throw new Error("NOT_ENOUGH_MONEY");
      }

      data.treasury -= cost;
      data.expenses += cost;

      createdFactory = {
        id: crypto.randomUUID(),
        name: name.trim(),
        type,
        level: 1,
        status: "active",
        createdAt: new Date().toISOString()
      };

      data.factories.push(createdFactory);

      return economy;
    });

    res.status(201).json({
      message: "کارخانه با موفقیت ساخته شد.",
      factory: createdFactory
    });

  } catch (error) {
    console.error(error);

    if (error.message === "NOT_ENOUGH_MONEY") {
      return res.status(400).json({
        message: "موجودی خزانه برای ساخت این کارخانه کافی نیست."
      });
    }

    res.status(500).json({
      message: "ساخت کارخانه ناموفق بود."
    });
  }
});

// تغییر نرخ مالیات
router.patch("/tax", requireLogin, async (req, res) => {
  try {
    const country = getPlayerCountry(req.session.userId);

    if (!country) {
      return res.status(400).json({
        message: "ابتدا کشور خود را انتخاب کن."
      });
    }

    const taxRate = Number(req.body.taxRate);

    if (!Number.isInteger(taxRate) || taxRate < 0 || taxRate > 50) {
      return res.status(400).json({
        message: "نرخ مالیات باید بین صفر تا ۵۰ باشد."
      });
    }

    let updated = false;

    await updateData("economy.json", economy => {
      let data = economy.find(
        item => item.countryId === country.id
      );

      if (!data) {
        data = {
          countryId: country.id,
          treasury: 10000,
          income: 0,
          expenses: 0,
          factories: [],
          resources: {},
          taxRate: 10
        };

        economy.push(data);
      }

      data.taxRate = taxRate;
      data.updatedAt = new Date().toISOString();

      updated = true;

      return economy;
    });

    res.json({
      message: "نرخ مالیات تغییر کرد.",
      taxRate
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "تغییر مالیات ناموفق بود."
    });
  }
});

// تاریخچه اقتصادی
router.get("/history", requireLogin, (req, res) => {
  try {
    const country = getPlayerCountry(req.session.userId);

    if (!country) {
      return res.status(400).json({
        message: "ابتدا کشور خود را انتخاب کن."
      });
    }

    const economy = readData("economy.json");

    const data = economy.find(
      item => item.countryId === country.id
    );

    res.json({
      history: data?.history || []
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "دریافت تاریخچه ناموفق بود."
    });
  }
});

module.exports = router;
