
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

// مشاهده قراردادهای تجاری
router.get("/contracts", requireLogin, (req, res) => {
  try {
    const country = getCountry(req.session.userId);

    if (!country) {
      return res.status(403).json({ error: "ابتدا یک کشور انتخاب کنید." });
    }

    const contracts = readData("economy.json").filter(
      item =>
        item.type === "trade_contract" &&
        (item.fromCountryId === country.id ||
          item.toCountryId === country.id)
    );

    res.json({ contracts });
  } catch {
    res.status(500).json({ error: "دریافت قراردادها ناموفق بود." });
  }
});

// ثبت پیشنهاد قرارداد تجاری
router.post("/contracts", requireLogin, async (req, res) => {
  try {
    const country = getCountry(req.session.userId);
    const { toCountryId, resource, quantity, price } = req.body;

    if (!country) {
      return res.status(403).json({ error: "کشور شما مشخص نیست." });
    }

    if (
      typeof toCountryId !== "string" ||
      toCountryId === country.id ||
      typeof resource !== "string" ||
      resource.trim().length < 2 ||
      resource.length > 50 ||
      !Number.isSafeInteger(quantity) ||
      quantity < 1 ||
      quantity > 100000 ||
      !Number.isSafeInteger(price) ||
      price < 1 ||
      price > 1000000000
    ) {
      return res.status(400).json({ error: "اطلاعات قرارداد معتبر نیست." });
    }

    const countries = readData("countries.json");
    const target = countries.find(item => item.id === toCountryId);

    if (!target) {
      return res.status(404).json({ error: "کشور مقصد پیدا نشد." });
    }

    const contract = {
      id: crypto.randomUUID(),
      type: "trade_contract",
      fromCountryId: country.id,
      toCountryId,
      resource: resource.trim(),
      quantity,
      price,
      status: "pending",
      createdAt: new Date().toISOString()
    };

    await updateData("economy.json", data => {
      data.push(contract);
      return data;
    });

    res.status(201).json({
      message: "پیشنهاد قرارداد ثبت شد.",
      contract
    });
  } catch {
    res.status(500).json({ error: "ثبت قرارداد ناموفق بود." });
  }
});

// مشاهده محموله‌های دریایی
router.get("/ships", requireLogin, (req, res) => {
  try {
    const country = getCountry(req.session.userId);

    if (!country) {
      return res.status(403).json({ error: "ابتدا کشور انتخاب کنید." });
    }

    const ships = readData("ships.json").filter(
      ship =>
        ship.ownerCountryId === country.id ||
        ship.destinationCountryId === country.id
    );

    res.json({ ships });
  } catch {
    res.status(500).json({ error: "دریافت اطلاعات کشتی‌ها ناموفق بود." });
  }
});

// ثبت محموله دریایی
router.post("/ships", requireLogin, async (req, res) => {
  try {
    const country = getCountry(req.session.userId);
    const { destinationCountryId, shipType, cargo, quantity } = req.body;

    if (!country) {
      return res.status(403).json({ error: "کشور شما مشخص نیست." });
    }

    const capacities = {
      container: 1000,
      tanker: 2000,
      cargo: 1500
    };

    if (
      !destinationCountryId ||
      destinationCountryId === country.id ||
      !Object.prototype.hasOwnProperty.call(capacities, shipType) ||
      typeof cargo !== "string" ||
      cargo.trim().length < 2 ||
      cargo.length > 50 ||
      !Number.isSafeInteger(quantity) ||
      quantity < 1 ||
      quantity > capacities[shipType]
    ) {
      return res.status(400).json({ error: "اطلاعات محموله معتبر نیست." });
    }

    const target = readData("countries.json").find(
      item => item.id === destinationCountryId
    );

    if (!target) {
      return res.status(404).json({ error: "کشور مقصد پیدا نشد." });
    }

    const ship = {
      id: crypto.randomUUID(),
      ownerCountryId: country.id,
      destinationCountryId,
      shipType,
      cargo: cargo.trim(),
      quantity,
      status: "registered",
      createdAt: new Date().toISOString()
    };

    await updateData("ships.json", data => {
      data.push(ship);
      return data;
    });

    res.status(201).json({
      message: "محموله دریایی ثبت شد.",
      ship
    });
  } catch {
    res.status(500).json({ error: "ثبت محموله ناموفق بود." });
  }
});

module.exports = router;
