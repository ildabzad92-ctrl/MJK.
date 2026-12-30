
const express = require("express");
const { readData, updateData } = require("../utils/database");

const router = express.Router();

function requireLogin(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({
      message: "ابتدا وارد حساب کاربری شو."
    });
  }

  next();
}

// نمایش فهرست کشورهای فعال
router.get("/", (req, res) => {
  try {
    const allCountries = readData("countries.json");

    const countries = allCountries
      .filter(country => country.available !== false)
      .map(country => ({
        id: country.id,
        name: country.name,
        flag: country.flag,
        population: country.population,
        economy: country.economy,
        power: country.power,
        resources: country.resources || [],
        special: country.special || false,
        diamond: country.diamond || false,
        controlsStrait: country.controlsStrait || false,
        vip: country.vip || false,
        ownerId: country.ownerId || null,
        description: country.description || "",
        claimPrice: country.claimPrice ?? 0,
        claimPriceToman: country.claimPriceToman ?? 0,
        requiresVip: country.requiresVip || false,
        hasOil: country.hasOil || false,
        available: true
      }));

    res.json({
      total: countries.length,
      countries
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "دریافت کشورها ناموفق بود."
    });
  }
});

// نمایش اطلاعات یک کشور
router.get("/:id", (req, res) => {
  try {
    const countries = readData("countries.json");

    const country = countries.find(
      item => item.id === req.params.id
    );

    if (!country || country.available === false) {
      return res.status(404).json({
        message: "کشور پیدا نشد."
      });
    }

    res.json({ country });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "دریافت اطلاعات کشور ناموفق بود."
    });
  }
});

// انتخاب کشور رایگان
router.post("/select", requireLogin, async (req, res) => {
  try {
    const { countryId } = req.body;

    if (typeof countryId !== "string") {
      return res.status(400).json({
        message: "شناسه کشور معتبر نیست."
      });
    }

    const countries = readData("countries.json");

    const country = countries.find(
      item =>
        item.id === countryId &&
        item.available !== false
    );

    if (!country) {
      return res.status(404).json({
        message: "کشور موردنظر پیدا نشد."
      });
    }

    // کشورهای دارای قیمت تا زمان راه‌اندازی پرداخت معتبر قابل انتخاب نیستند.
    const price = Number(
      country.claimPriceToman ?? country.claimPrice ?? 0
    );

    if (price > 0) {
      return res.status(403).json({
        code: "COUNTRY_PAYMENT_REQUIRED",
        message: "انتخاب این کشور نیازمند پرداخت است؛ سیستم پرداخت هنوز فعال نشده است."
      });
    }

    let selectedCountry = null;

    await updateData("users.json", async currentUsers => {
      const currentUser = currentUsers.find(
        item => item.id === req.session.userId
      );

      if (!currentUser) {
        throw new Error("USER_NOT_FOUND");
      }

      if (currentUser.countryId) {
        throw new Error("USER_ALREADY_HAS_COUNTRY");
      }

      if (currentUser.tribeId) {
        throw new Error("USER_ALREADY_HAS_TRIBE");
      }

      await updateData("countries.json", currentCountries => {
        const currentCountry = currentCountries.find(
          item =>
            item.id === countryId &&
            item.available !== false
        );

        if (!currentCountry) {
          throw new Error("COUNTRY_NOT_FOUND");
        }

        if (currentCountry.ownerId) {
          throw new Error("COUNTRY_ALREADY_OWNED");
        }

        const currentPrice = Number(
          currentCountry.claimPriceToman ??
          currentCountry.claimPrice ??
          0
        );

        if (currentPrice > 0) {
          throw new Error("COUNTRY_PAYMENT_REQUIRED");
        }

        currentCountry.ownerId = currentUser.id;
        currentCountry.updatedAt = new Date().toISOString();

        selectedCountry = currentCountry;

        return currentCountries;
      });

      currentUser.countryId = countryId;

      return currentUsers;
    });

    res.json({
      message: "کشور با موفقیت انتخاب شد.",
      country: {
        id: selectedCountry.id,
        name: selectedCountry.name,
        flag: selectedCountry.flag
      }
    });

  } catch (error) {
    console.error(error);

    const messages = {
      USER_NOT_FOUND: "کاربر پیدا نشد.",
      USER_ALREADY_HAS_COUNTRY:
        "شما قبلاً یک کشور انتخاب کرده‌اید.",
      USER_ALREADY_HAS_TRIBE:
        "شما عضو یک قبیله هستید و نمی‌توانید کشور بگیرید.",
      COUNTRY_ALREADY_OWNED:
        "این کشور قبلاً توسط بازیکن دیگری انتخاب شده است.",
      COUNTRY_NOT_FOUND: "کشور پیدا نشد.",
      COUNTRY_PAYMENT_REQUIRED:
        "انتخاب این کشور نیازمند پرداخت است؛ سیستم پرداخت هنوز فعال نشده است."
    };

    const status =
      error.message === "USER_NOT_FOUND" ||
      error.message === "COUNTRY_NOT_FOUND" ? 404 :
      error.message === "COUNTRY_PAYMENT_REQUIRED" ? 403 :
      409;

    res.status(status).json({
      code: error.message,
      message: messages[error.message] ||
        "انتخاب کشور ناموفق بود."
    });
  }
});

module.exports = router;
