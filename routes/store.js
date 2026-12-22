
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

// نمایش فروشگاه
router.get("/", requireLogin, (req, res) => {
  try {
    const products = readData("store.json");

    res.json({
      products: products.map(product => ({
        id: product.id,
        name: product.name,
        description: product.description,
        price: product.price,
        currency: product.currency,
        benefits: product.benefits
      }))
    });
  } catch {
    res.status(500).json({ error: "دریافت فروشگاه ناموفق بود." });
  }
});

// مشاهده جزئیات بسته
router.get("/:id", requireLogin, (req, res) => {
  try {
    const product = readData("store.json").find(
      item => item.id === req.params.id
    );

    if (!product) {
      return res.status(404).json({ error: "بسته پیدا نشد." });
    }

    res.json({ product });
  } catch {
    res.status(500).json({ error: "دریافت اطلاعات بسته ناموفق بود." });
  }
});

// ثبت درخواست خرید
router.post("/purchase/:id", requireLogin, async (req, res) => {
  try {
    const products = readData("store.json");
    const product = products.find(
      item => item.id === req.params.id
    );

    if (!product) {
      return res.status(404).json({ error: "بسته پیدا نشد." });
    }

    if (
      !Number.isSafeInteger(product.price) ||
      product.price < 0
    ) {
      return res.status(400).json({ error: "قیمت بسته معتبر نیست." });
    }

    const transaction = {
      id: crypto.randomUUID(),
      userId: req.session.userId,
      productId: product.id,
      productName: product.name,
      amount: product.price,
      currency: product.currency || "IRR",
      status: "pending",
      createdAt: new Date().toISOString()
    };

    await updateData("transactions.json", data => {
      data.push(transaction);
      return data;
    });

    res.status(201).json({
      message: "درخواست خرید ثبت شد و در انتظار پرداخت است.",
      transaction
    });
  } catch {
    res.status(500).json({ error: "ثبت درخواست خرید ناموفق بود." });
  }
});

module.exports = router;
