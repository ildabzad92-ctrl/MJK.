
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

// نمایش گروهک‌های فعال
router.get("/", (req, res) => {
  try {
    const allGroups = readData("tribes.json");

    const groups = allGroups.filter(
      group => group.available !== false
    );

    res.json({
      total: groups.length,
      groups: groups.map(group => ({
        id: group.id,
        name: group.name,
        symbol: group.symbol || "🚩",
        description: group.description,
        leaderId: group.leaderId,
        memberCount: Array.isArray(group.members)
          ? group.members.length
          : 0,
        capacity: group.capacity || 50,
        level: group.level || 1,
        special: Boolean(group.special),
        verified: group.id === "group_013",
        createdAt: group.createdAt
      }))
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "دریافت گروهک‌ها ناموفق بود."
    });
  }
});

// اطلاعات یک گروهک
router.get("/:id", (req, res) => {
  try {
    const groups = readData("tribes.json");

    const group = groups.find(
      item =>
        item.id === req.params.id &&
        item.available !== false
    );

    if (!group) {
      return res.status(404).json({
        message: "گروهک پیدا نشد."
      });
    }

    res.json({
      group: {
        id: group.id,
        name: group.name,
        symbol: group.symbol || "🚩",
        description: group.description,
        leaderId: group.leaderId,
        members: group.members || [],
        memberCount: (group.members || []).length,
        capacity: group.capacity || 50,
        level: group.level || 1,
        special: Boolean(group.special),
        verified: group.id === "group_013",
        createdAt: group.createdAt
      }
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "دریافت اطلاعات گروهک ناموفق بود."
    });
  }
});

// عضویت در گروهک
router.post("/join", requireLogin, async (req, res) => {
  try {
    const { tribeId } = req.body;

    if (
      typeof tribeId !== "string" ||
      tribeId.length < 1 ||
      tribeId.length > 100
    ) {
      return res.status(400).json({
        message: "شناسه گروهک معتبر نیست."
      });
    }

    let joinedGroup = null;

    await updateData("users.json", async currentUsers => {
      const currentUser = currentUsers.find(
        item => item.id === req.session.userId
      );

      if (!currentUser) {
        throw new Error("USER_NOT_FOUND");
      }

      if (currentUser.tribeId) {
        throw new Error("USER_ALREADY_IN_GROUP");
      }

      if (currentUser.countryId) {
        throw new Error("USER_ALREADY_HAS_COUNTRY");
      }

      await updateData("tribes.json", currentGroups => {
        const currentGroup = currentGroups.find(
          item => item.id === tribeId
        );

        if (
          !currentGroup ||
          currentGroup.available === false
        ) {
          throw new Error("GROUP_NOT_FOUND");
        }

        if (!Array.isArray(currentGroup.members)) {
          currentGroup.members = [];
        }

        if (currentGroup.members.includes(currentUser.id)) {
          throw new Error("ALREADY_MEMBER");
        }

        const capacity = Number(currentGroup.capacity) || 50;

        if (currentGroup.members.length >= capacity) {
          throw new Error("GROUP_FULL");
        }

        currentGroup.members.push(currentUser.id);
        currentGroup.updatedAt = new Date().toISOString();

        joinedGroup = currentGroup;

        return currentGroups;
      });

      // حفظ نام قدیمی فیلد برای سازگاری با نسخه قبلی بازی
      currentUser.tribeId = tribeId;

      return currentUsers;
    });

    res.json({
      message: "با موفقیت عضو گروهک شدی.",
      group: {
        id: joinedGroup.id,
        name: joinedGroup.name,
        symbol: joinedGroup.symbol || "🚩",
        memberCount: joinedGroup.members.length
      }
    });

  } catch (error) {
    console.error(error);

    const messages = {
      USER_NOT_FOUND: "کاربر پیدا نشد.",
      USER_ALREADY_IN_GROUP: "شما قبلاً عضو یک گروهک شده‌اید.",
      USER_ALREADY_HAS_COUNTRY: "شما کشور دارید و نمی‌توانید عضو گروهک شوید.",
      GROUP_NOT_FOUND: "گروهک پیدا نشد یا دیگر فعال نیست.",
      ALREADY_MEMBER: "شما از قبل عضو این گروهک هستید.",
      GROUP_FULL: "ظرفیت این گروهک تکمیل شده است."
    };

    const status =
      error.message === "USER_NOT_FOUND" ||
      error.message === "GROUP_NOT_FOUND"
        ? 404
        : error.message === "GROUP_FULL"
          ? 409
          : 409;

    res.status(status).json({
      message: messages[error.message] || "عضویت ناموفق بود."
    });
  }
});

module.exports = router;
