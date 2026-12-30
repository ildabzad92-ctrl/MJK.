const express = require("express");
const crypto = require("crypto");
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

function getMarketPrice(market) {
  const stock = Number(market.totalStock) || 0;
  const closedStraits = (market.straits || [])
    .filter(strait => strait.closed).length;

  const randomChange = Math.floor(Math.random() * 21) - 10;

  return Math.max(
    10,
    Math.round(100 + stock * 0.1 + closedStraits * 25 + randomChange)
  );
}

// مشاهده بازار نفت
router.get("/", (req, res) => {
  try {
    const market = readData("oil-market.json");

    res.json({
      price: market.price,
      totalStock: market.totalStock,
      straits: market.straits || [],
      lastUpdated: market.lastUpdated
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "دریافت اطلاعات بازار نفت ناموفق بود."
    });
  }
});

// خرید نفت
router.post("/buy", requireLogin, async (req, res) => {
  try {
    const quantity = Number(req.body.quantity);

    if (
      !Number.isSafeInteger(quantity) ||
      quantity < 1 ||
      quantity > 100000
    ) {
      return res.status(400).json({
        message: "مقدار خرید باید عدد صحیح بین ۱ تا ۱۰۰۰۰۰ باشد."
      });
    }

    const users = readData("users.json");
    const countries = readData("countries.json");

    const user = users.find(
      item => item.id === req.session.userId
    );

    if (!user) {
      return res.status(404).json({
        message: "کاربر پیدا نشد."
      });
    }

    if (!user.countryId) {
      return res.status(400).json({
        message: "برای خرید نفت باید کشور داشته باشی."
      });
    }

    const country = countries.find(
      item =>
        item.id === user.countryId &&
        item.ownerId === user.id
    );

    if (!country) {
      return res.status(403).json({
        message: "مالکیت کشور تأیید نشد."
      });
    }

    let result = null;

    await updateData("economy.json", async economy => {
      let account = economy.find(
        item => item.countryId === country.id
      );

      if (!account) {
        account = {
          countryId: country.id,
          treasury: 10000,
          income: 0,
          expenses: 0,
          factories: [],
          resources: {},
          taxRate: 10
        };

        economy.push(account);
      }

      if (
        !account.resources ||
        typeof account.resources !== "object"
      ) {
        account.resources = {};
      }

      await updateData("oil-market.json", market => {
        if (!Array.isArray(market.straits)) {
          market.straits = [];
        }

        if (!Array.isArray(market.transactions)) {
          market.transactions = [];
        }

        if (
          !market.holdings ||
          typeof market.holdings !== "object"
        ) {
          market.holdings = {};
        }

        const price = Number(market.price) || 100;
        const totalCost = price * quantity;

        if (!Number.isSafeInteger(totalCost)) {
          throw new Error("INVALID_COST");
        }

        if (
          typeof account.treasury !== "number" ||
          account.treasury < totalCost
        ) {
          throw new Error("NOT_ENOUGH_MONEY");
        }

        account.treasury -= totalCost;
        account.expenses =
          (Number(account.expenses) || 0) + totalCost;

        account.resources.oil =
          (Number(account.resources.oil) || 0) + quantity;

        market.holdings[user.id] =
          (Number(market.holdings[user.id]) || 0) + quantity;

        market.totalStock =
          (Number(market.totalStock) || 0) + quantity;

        market.transactions.push({
          id: crypto.randomUUID(),
          userId: user.id,
          countryId: country.id,
          type: "buy",
          quantity,
          unitPrice: price,
          totalCost,
          createdAt: new Date().toISOString()
        });

        market.transactions =
          market.transactions.slice(-100);

        market.price = getMarketPrice(market);
        market.lastUpdated = new Date().toISOString();

        result = {
          quantity,
          unitPrice: price,
          totalCost,
          newPrice: market.price,
          remainingOil: account.resources.oil,
          remainingTreasury: account.treasury
        };

        return market;
      });

      return economy;
    });

    res.json({
      message: "نفت با موفقیت خریداری شد.",
      purchase: result
    });

  } catch (error) {
    console.error(error);

    const messages = {
      NOT_ENOUGH_MONEY:
        "موجودی خزانه برای خرید نفت کافی نیست.",
      INVALID_COST:
        "مبلغ خرید معتبر نیست."
    };

    res.status(
      error.message === "NOT_ENOUGH_MONEY" ||
      error.message === "INVALID_COST" ? 400 : 500
    ).json({
      message:
        messages[error.message] ||
        "خرید نفت ناموفق بود."
    });
  }
});

module.exports = router;
