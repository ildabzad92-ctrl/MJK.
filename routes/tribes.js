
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

// نمایش تمام قبیله‌ها
router.get("/", (req, res) => {
  try {
    const tribes = readData("tribes.json");

    res.json({
      total: tribes.length,
      tribes: tribes.map(tribe => ({
        id: tribe.id,
        name: tribe.name,
        description: tribe.description,
        leaderId: tribe.leaderId,
        memberCount: (tribe.members || []).length,
        special: Boolean(tribe.special),
        createdAt: tribe.createdAt
      }))
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "دریافت قبیله‌ها ناموفق بود."
    });
  }
});

// اطلاعات یک قبیله
router.get("/:id", (req, res) => {
  try {
    const tribes = readData("tribes.json");

    const tribe = tribes.find(
      item => item.id === req.params.id
    );

    if (!tribe) {
      return res.status(404).json({
        message: "قبیله پیدا نشد."
      });
    }

    res.json({
      tribe: {
        id: tribe.id,
        name: tribe.name,
        description: tribe.description,
        leaderId: tribe.leaderId,
        members: tribe.members || [],
        special: Boolean(tribe.special),
        createdAt: tribe.createdAt
      }
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "دریافت اطلاعات قبیله ناموفق بود."
    });
  }
});

// عضویت در قبیله
router.post("/join", requireLogin, async (req, res) => {
  try {
    const { tribeId } = req.body;

    if (typeof tribeId !== "string") {
      return res.status(400).json({
        message: "شناسه قبیله معتبر نیست."
      });
    }

    const tribes = readData("tribes.json");

    const tribe = tribes.find(
      item => item.id === tribeId
    );

    if (!tribe) {
      return res.status(404).json({
        message: "قبیله موردنظر پیدا نشد."
      });
    }

    let joinedTribe = null;

    await updateData("users.json", async currentUsers => {
      const currentUser = currentUsers.find(
        item => item.id === req.session.userId
      );

      if (!currentUser) {
        throw new Error("USER_NOT_FOUND");
      }

      if (currentUser.tribeId) {
        throw new Error("USER_ALREADY_IN_TRIBE");
      }

      if (currentUser.countryId) {
        throw new Error("USER_ALREADY_HAS_COUNTRY");
      }

      await updateData("tribes.json", currentTribes => {
        const currentTribe = currentTribes.find(
          item => item.id === tribeId
        );

        if (!currentTribe) {
          throw new Error("TRIBE_NOT_FOUND");
        }

        if (!Array.isArray(currentTribe.members)) {
          currentTribe.members = [];
        }

        if (currentTribe.members.includes(currentUser.id)) {
          throw new Error("ALREADY_MEMBER");
        }

        currentTribe.members.push(currentUser.id);
        currentTribe.updatedAt = new Date().toISOString();

        joinedTribe = currentTribe;

        return currentTribes;
      });

      currentUser.tribeId = tribeId;

      return currentUsers;
    });

    res.json({
      message: "با موفقیت عضو قبیله شدی.",
      tribe: {
        id: joinedTribe.id,
        name: joinedTribe.name,
        memberCount: joinedTribe.members.length
      }
    });

  } catch (error) {
    console.error(error);

    const messages = {
      USER_NOT_FOUND:
        "کاربر پیدا نشد.",
      USER_ALREADY_IN_TRIBE:
        "شما قبلاً عضو یک قبیله شده‌اید.",
      USER_ALREADY_HAS_COUNTRY:
        "شما کشور دارید و نمی‌توانید عضو قبیله شوید.",
      TRIBE_NOT_FOUND:
        "قبیله پیدا نشد.",
      ALREADY_MEMBER:
        "شما از قبل عضو این قبیله هستید."
    };

    const status =
      error.message === "USER_NOT_FOUND" ||
      error.message === "TRIBE_NOT_FOUND"
        ? 404
        : 409;

    res.status(status).json({
      message: messages[error.message] || "عضویت ناموفق بود."
    });
  }
});

module.exports = router;
