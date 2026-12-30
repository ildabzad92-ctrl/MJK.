
const fs = require("fs");
const path = require("path");

const DATA_DIR =
  process.env.DATA_DIR ||
  path.join(__dirname, "..", "data");

const SEED_COUNTRIES_PATH = path.join(
  __dirname,
  "..",
  "seed",
  "countries.json"
);

const SEED_GROUPS_PATH = path.join(
  __dirname,
  "..",
  "seed",
  "groups.json"
);

const DEFAULT_DATA = {
  "users.json": [],
  "countries.json": [],
  "tribes.json": [],
  "economy.json": [],
  "oil-market.json": {
    price: 100,
    totalStock: 0,
    straits: [],
    transactions: [],
    lastUpdated: null
  },
  "missions.json": [],
  "chats.json": [],
  "diplomacy.json": [],
  "world.json": [],
  "ships.json": [],
  "store.json": [],
  "transactions.json": [],
  "security.json": [],
  "war.json": {
    warSystem: {
      enabled: true,
      season: 1,
      status: "active"
    },
    operations: [],
    transports: [],
    airUnits: [],
    navalUnits: [],
    groundUnits: [],
    defenseSystems: [],
    alliances: [],
    battles: [],
    events: [],
    reports: [],
    settings: {
      showCountryBorders: true,
      showTransportRoutes: true,
      showAircraft: true,
      showShips: true,
      showGroundUnits: true,
      showDefenseStatus: true,
      allowAirTransport: true,
      allowSeaTransport: true,
      allowAbstractInterception: true
    },
    lastUpdated: null
  }
};

const writeQueues = new Map();

function initializeDatabase() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  for (const [file, defaultValue] of Object.entries(DEFAULT_DATA)) {
    const filePath = path.join(DATA_DIR, file);

    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(
        filePath,
        JSON.stringify(defaultValue, null, 2),
        "utf8"
      );
    }
  }

  migrateCountriesFromSeed();
  migrateGroupsFromSeed();
}

// مهاجرت کشورها بدون حذف مالکیت و اطلاعات قبلی
function migrateCountriesFromSeed() {
  try {
    if (!fs.existsSync(SEED_COUNTRIES_PATH)) {
      console.log("Countries seed file not found. Migration skipped.");
      return;
    }

    const seedCountries = JSON.parse(
      fs.readFileSync(SEED_COUNTRIES_PATH, "utf8")
    );

    if (
      !Array.isArray(seedCountries) ||
      seedCountries.length !== 70
    ) {
      console.error("Countries seed must contain exactly 70 countries.");
      return;
    }

    const countriesPath = path.join(DATA_DIR, "countries.json");

    const existingCountries = JSON.parse(
      fs.readFileSync(countriesPath, "utf8")
    );

    if (!Array.isArray(existingCountries)) {
      console.error("Existing countries data is invalid.");
      return;
    }

    const existingById = new Map(
      existingCountries.map(country => [country.id, country])
    );

    const seedIds = new Set(
      seedCountries.map(country => country.id)
    );

    const migratedCountries = seedCountries.map(seedCountry => {
      const existing = existingById.get(seedCountry.id);

      return {
        ...(existing || {}),
        ...seedCountry,
        ownerId: existing
          ? (existing.ownerId ?? null)
          : (seedCountry.ownerId ?? null),
        available: true
      };
    });

    // کشورهایی که در فهرست جدید نیستند حذف نمی‌شوند.
    for (const oldCountry of existingCountries) {
      if (!seedIds.has(oldCountry.id)) {
        migratedCountries.push({
          ...oldCountry,
          available: false
        });
      }
    }

    const oldContent = JSON.stringify(existingCountries);
    const newContent = JSON.stringify(migratedCountries);

    if (oldContent !== newContent) {
      const temporaryPath = `${countriesPath}.migration.tmp`;

      fs.writeFileSync(
        temporaryPath,
        JSON.stringify(migratedCountries, null, 2),
        "utf8"
      );

      fs.renameSync(temporaryPath, countriesPath);
    }

    console.log(
      `Countries migration completed: ${seedCountries.length} countries loaded.`
    );
  } catch (error) {
    console.error("Countries migration error:", error.message);
  }
}

// مهاجرت گروهک‌ها بدون حذف اعضا و اطلاعات قبلی
function migrateGroupsFromSeed() {
  try {
    if (!fs.existsSync(SEED_GROUPS_PATH)) {
      console.log("Groups seed file not found. Migration skipped.");
      return;
    }

    const seedGroups = JSON.parse(
      fs.readFileSync(SEED_GROUPS_PATH, "utf8")
    );

    if (!Array.isArray(seedGroups) || seedGroups.length !== 18) {
      console.error("Groups seed must contain exactly 18 groups.");
      return;
    }

    const groupsPath = path.join(DATA_DIR, "tribes.json");

    const existingGroups = JSON.parse(
      fs.readFileSync(groupsPath, "utf8")
    );

    if (!Array.isArray(existingGroups)) {
      console.error("Existing groups data is invalid.");
      return;
    }

    const existingById = new Map(
      existingGroups.map(group => [group.id, group])
    );

    const seedIds = new Set(
      seedGroups.map(group => group.id)
    );

    const migratedGroups = seedGroups.map(seedGroup => {
      const existing = existingById.get(seedGroup.id);

      return {
        ...seedGroup,
        ...(existing || {}),
        id: seedGroup.id,
        name: seedGroup.name,
        symbol: seedGroup.symbol,
        description: seedGroup.description,
        members:
          existing && Array.isArray(existing.members)
            ? existing.members
            : [],
        ownerId: existing
          ? (existing.ownerId ?? null)
          : (seedGroup.ownerId ?? null),
        leaderId: existing
          ? (existing.leaderId ?? seedGroup.leaderId ?? null)
          : (seedGroup.leaderId ?? null),
        available: true
      };
    });

    // گروهک‌های قدیمی حذف نمی‌شوند؛ فقط آرشیو می‌شوند.
    for (const oldGroup of existingGroups) {
      if (!seedIds.has(oldGroup.id)) {
        migratedGroups.push({
          ...oldGroup,
          available: false
        });
      }
    }

    const oldContent = JSON.stringify(existingGroups);
    const newContent = JSON.stringify(migratedGroups);

    if (oldContent !== newContent) {
      const temporaryPath = `${groupsPath}.migration.tmp`;

      fs.writeFileSync(
        temporaryPath,
        JSON.stringify(migratedGroups, null, 2),
        "utf8"
      );

      fs.renameSync(temporaryPath, groupsPath);
    }

    console.log("Groups migration completed: 18 groups loaded.");
  } catch (error) {
    console.error("Groups migration error:", error.message);
  }
}

function getFilePath(file) {
  if (!Object.prototype.hasOwnProperty.call(DEFAULT_DATA, file)) {
    throw new Error("فایل اطلاعاتی نامعتبر است.");
  }

  return path.join(DATA_DIR, file);
}

function readData(file) {
  const filePath = getFilePath(file);

  try {
    const content = fs.readFileSync(filePath, "utf8");
    const data = JSON.parse(content);

    if (
      !Array.isArray(data) &&
      (typeof data !== "object" || data === null)
    ) {
      throw new Error("ساختار اطلاعات نامعتبر است.");
    }

    return data;
  } catch (error) {
    console.error(`Database read error (${file}):`, error.message);
    throw new Error("خواندن اطلاعات بازی ناموفق بود.");
  }
}

function writeData(file, data) {
  const filePath = getFilePath(file);

  if (
    !Array.isArray(data) &&
    (typeof data !== "object" || data === null)
  ) {
    throw new Error("اطلاعات ارسالی معتبر نیست.");
  }

  const previous = writeQueues.get(file) || Promise.resolve();

  const current = previous.then(async () => {
    const temporaryPath = `${filePath}.tmp`;

    await fs.promises.writeFile(
      temporaryPath,
      JSON.stringify(data, null, 2),
      "utf8"
    );

    await fs.promises.rename(temporaryPath, filePath);
  });

  writeQueues.set(file, current.catch(() => {}));

  return current;
}

async function updateData(file, updater) {
  if (typeof updater !== "function") {
    throw new Error("تابع ویرایش اطلاعات معتبر نیست.");
  }

  const previous = writeQueues.get(file) || Promise.resolve();

  const current = previous.then(async () => {
    const data = readData(file);
    const updated = await updater(data);

    if (
      !Array.isArray(updated) &&
      (typeof updated !== "object" || updated === null)
    ) {
      throw new Error("نتیجه ویرایش اطلاعات نامعتبر است.");
    }

    const filePath = getFilePath(file);
    const temporaryPath = `${filePath}.tmp`;

    await fs.promises.writeFile(
      temporaryPath,
      JSON.stringify(updated, null, 2),
      "utf8"
    );

    await fs.promises.rename(temporaryPath, filePath);

    return updated;
  });

  writeQueues.set(file, current.catch(() => {}));

  return current;
}

initializeDatabase();

module.exports = {
  initializeDatabase,
  readData,
  writeData,
  updateData
};
