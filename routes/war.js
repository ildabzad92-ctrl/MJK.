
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
      error: "ابتدا وارد حساب کاربری شوید."
    });
  }

  next();
}

function getPlayerCountry(userId) {
  return readData("countries.json").find(
    country => country.ownerId === userId
  );
}

// دریافت وضعیت کلی جنگ
router.get("/status", requireLogin, (req, res) => {
  try {
    const war = readData("war.json");
    const countries = readData("countries.json");

    res.json({
      success: true,
      warSystem: war.warSystem,
      operations: war.operations,
      transports: war.transports,
      airUnits: war.airUnits,
      navalUnits: war.navalUnits,
      groundUnits: war.groundUnits,
      defenseSystems: war.defenseSystems,
      events: war.events.slice(-50),
      countries: countries.map(country => ({
        id: country.id,
        name: country.name,
        flag: country.flag,
        ownerId: country.ownerId
      }))
    });
  } catch (error) {
    console.error("War status error:", error);

    res.status(500).json({
      error: "دریافت اطلاعات جنگ ناموفق بود."
    });
  }
});

// ثبت انتقال تجهیزات بین کشورها
router.post("/transport", requireLogin, async (req, res) => {
  try {
    const { destinationId, transportType, equipmentName } = req.body;

    const origin = getPlayerCountry(req.session.userId);

    if (!origin) {
      return res.status(403).json({
        error: "ابتدا باید یک کشور انتخاب کنید."
      });
    }

    if (
      typeof destinationId !== "string" ||
      !["air", "sea"].includes(transportType) ||
      typeof equipmentName !== "string" ||
      !equipmentName.trim() ||
      equipmentName.trim().length > 60
    ) {
      return res.status(400).json({
        error: "اطلاعات انتقال معتبر نیست."
      });
    }

    const countries = readData("countries.json");

    const destination = countries.find(
      country => country.id === destinationId
    );

    if (!destination || destination.id === origin.id) {
      return res.status(400).json({
        error: "کشور مقصد معتبر نیست."
      });
    }

    const war = readData("war.json");

    if (
      transportType === "air" &&
      !war.settings.allowAirTransport
    ) {
      return res.status(403).json({
        error: "انتقال هوایی غیرفعال است."
      });
    }

    if (
      transportType === "sea" &&
      !war.settings.allowSeaTransport
    ) {
      return res.status(403).json({
        error: "انتقال دریایی غیرفعال است."
      });
    }

    const transport = {
      id: crypto.randomUUID(),
      ownerId: req.session.userId,
      originId: origin.id,
      originName: origin.name,
      destinationId: destination.id,
      destinationName: destination.name,
      transportType,
      equipmentName: equipmentName.trim(),
      status: "in_transit",
      progress: 0,
      speed: transportType === "air" ? 100 : 50,
      defense: 50,
      createdAt: new Date().toISOString()
    };

    await updateData("war.json", data => {
      data.transports.push(transport);

      data.events.push({
        id: crypto.randomUUID(),
        type: "transport_started",
        message: "یک انتقال تجهیزات جدید ثبت شد.",
        transportId: transport.id,
        createdAt: new Date().toISOString()
      });

      data.lastUpdated = new Date().toISOString();

      return data;
    });

    res.status(201).json({
      success: true,
      message: "انتقال تجهیزات ثبت شد.",
      transport
    });

  } catch (error) {
    console.error("War transport error:", error);

    res.status(500).json({
      error: "ثبت انتقال ناموفق بود."
    });
  }
});

// دریافت جزئیات یک انتقال
router.get("/transport/:id", requireLogin, (req, res) => {
  try {
    const war = readData("war.json");

    const transport = war.transports.find(
      item => item.id === req.params.id
    );

    if (!transport) {
      return res.status(404).json({
        error: "انتقال پیدا نشد."
      });
    }

    res.json({
      success: true,
      transport
    });

  } catch (error) {
    console.error("Transport details error:", error);

    res.status(500).json({
      error: "دریافت جزئیات ناموفق بود."
    });
  }
});

// ثبت نتیجه یک رویداد بازی‌محور
router.post("/events", requireLogin, async (req, res) => {
  try {
    const { eventType, description } = req.body;

    const allowedTypes = [
      "defense",
      "interception",
      "battle",
      "transport",
      "diplomacy"
    ];

    if (
      !allowedTypes.includes(eventType) ||
      typeof description !== "string" ||
      !description.trim() ||
      description.trim().length > 300
    ) {
      return res.status(400).json({
        error: "اطلاعات رویداد معتبر نیست."
      });
    }

    const event = {
      id: crypto.randomUUID(),
      type: eventType,
      description: description.trim(),
      userId: req.session.userId,
      createdAt: new Date().toISOString()
    };

    await updateData("war.json", data => {
      data.events.push(event);

      if (data.events.length > 2000) {
        data.events.splice(0, data.events.length - 2000);
      }

      data.lastUpdated = new Date().toISOString();

      return data;
    });

    res.status(201).json({
      success: true,
      event
    });

  } catch (error) {
    console.error("War event error:", error);

    res.status(500).json({
      error: "ثبت رویداد ناموفق بود."
    });
  }
});

module.exports = router;
