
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

// نمایش همه کشورها
router.get("/", (req, res) => {
  try {
    const countries = readData("countries.json");

    res.json({
      total: countries.length,
      countries: countries.map(country => ({
        id: country.id,
        name: country.name,
        flag: country.flag,
        population: country.population,
        economy: country.economy,
        power: country.power,
        special: country.special,
        vip: country.vip,
        ownerId: country.ownerId,
        description: country.description,
        claimPrice: country.claimPrice,
        requiresVip: country.requiresVip,
        hasOil: country.hasOil
      }))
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

    if (!country) {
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

// انتخاب کشور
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
      item => item.id === countryId
    );

    if (!country) {
      return res.status(404).json({
        message: "کشور موردنظر پیدا نشد."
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
          item => item.id === countryId
        );

        if (!currentCountry) {
          throw new Error("COUNTRY_NOT_FOUND");
        }

        if (currentCountry.ownerId) {
          throw new Error("COUNTRY_ALREADY_OWNED");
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
      USER_NOT_FOUND:
        "کاربر پیدا نشد.",
      USER_ALREADY_HAS_COUNTRY:
        "شما قبلاً یک کشور انتخاب کرده‌اید.",
      USER_ALREADY_HAS_TRIBE:
        "شما عضو یک قبیله هستید و نمی‌توانید کشور بگیرید.",
      COUNTRY_ALREADY_OWNED:
        "این کشور قبلاً توسط بازیکن دیگری انتخاب شده است.",
      COUNTRY_NOT_FOUND:
        "کشور پیدا نشد."
    };

    const status =
      error.message === "USER_NOT_FOUND" ? 404 :
      error.message === "COUNTRY_NOT_FOUND" ? 404 :
      409;

    res.status(status).json({
      message: messages[error.message] || "انتخاب کشور ناموفق بود."
    });
  }
});

module.exports = router;
