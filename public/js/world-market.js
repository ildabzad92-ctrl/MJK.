
(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  const number = value => Number(value || 0).toLocaleString("fa-IR");

  async function api(url, options = {}) {
    const response = await fetch(url, {
      credentials: "same-origin",
      ...options,
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers || {})
      }
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.message || data.error || "ارتباط با سرور برقرار نشد.");
    }

    return data;
  }

  function addStyles() {
    if ($("worldMarketStyles")) return;

    const style = document.createElement("style");
    style.id = "worldMarketStyles";
    style.textContent = `
      .wm-grid {
        display:grid;
        grid-template-columns:repeat(auto-fit,minmax(210px,1fr));
        gap:12px;
      }
      .wm-card {
        background:#1b2b43;
        border:1px solid #354b68;
        border-radius:12px;
        padding:15px;
        margin-bottom:10px;
      }
      .wm-card h3 {
        margin:0 0 10px;
        color:#e9bd62;
      }
      .wm-muted {
        color:#aab8ca;
        font-size:13px;
        line-height:2;
      }
      .wm-price {
        color:#e9bd62;
        font-size:25px;
        font-weight:bold;
        margin:12px 0;
      }
      .wm-tag {
        display:inline-block;
        padding:5px 9px;
        border-radius:7px;
        background:#263c57;
        margin:4px;
        font-size:12px;
      }
      .wm-button {
        width:100%;
        border:0;
        border-radius:8px;
        padding:11px;
        margin-top:12px;
        background:#d5a846;
        color:#172235;
        font-weight:bold;
        cursor:pointer;
      }
      .wm-button:disabled {
        opacity:.5;
        cursor:not-allowed;
      }
      .wm-message {
        margin-top:10px;
        font-size:13px;
        line-height:1.9;
      }
      .wm-error { color:#ff8585; }
      .wm-success { color:#64d69a; }
      .wm-open { color:#64d69a; }
      .wm-closed { color:#ff8585; }
    `;
    document.head.appendChild(style);
  }

  function addNavigation() {
    const nav = document.querySelector(".nav");
    if (!nav || $("worldMarketNav")) return;

    const button = document.createElement("button");
    button.id = "worldMarketNav";
    button.textContent = "🌐 کشورهای جهان";
    button.onclick = () => showWorldSection("worldCountries");
    nav.appendChild(button);

    const oilButton = document.createElement("button");
    oilButton.id = "oilMarketNav";
    oilButton.textContent = "🛢 بازار نفت";
    oilButton.onclick = () => showWorldSection("oilMarket");
    nav.appendChild(oilButton);
  }

  function addSections() {
    const main = document.querySelector("main.main");
    if (!main) return;

    if (!$("worldCountries")) {
      const section = document.createElement("section");
      section.id = "worldCountries";
      section.className = "section hidden";
      section.innerHTML = `
        <div class="panel">
          <h2 class="section-title">🌍 کشورهای جهان</h2>
          <p class="empty">
            فهرست ۷۰ کشور، وضعیت مالکیت، منابع و امکانات
          </p>
          <div id="worldCountriesMessage" class="wm-message"></div>
          <div id="worldCountriesList" class="wm-grid">
            در حال دریافت کشورها...
          </div>
        </div>
      `;
      main.insertBefore(section, $("globalMessage"));
    }

    if (!$("oilMarket")) {
      const section = document.createElement("section");
      section.id = "oilMarket";
      section.className = "section hidden";
      section.innerHTML = `
        <div class="panel">
          <h2 class="section-title">🛢 بازار جهانی نفت</h2>
          <div id="oilMarketInfo">در حال دریافت اطلاعات بازار...</div>
        </div>

        <div class="panel">
          <h2 class="section-title">خرید نفت برای کشور</h2>
          <label for="oilQuantity">مقدار نفت</label>
          <input id="oilQuantity" type="number" min="1" max="100000" value="100">
          <button class="btn" id="buyOilButton">خرید نفت</button>
          <div id="oilBuyMessage" class="message"></div>
        </div>
      `;
      main.insertBefore(section, $("globalMessage"));
    }

    $("buyOilButton").onclick = buyOil;
  }

  function showWorldSection(id) {
    document.querySelectorAll(".section").forEach(section => {
      section.classList.add("hidden");
    });

    $(id).classList.remove("hidden");

    document.querySelectorAll(".nav button").forEach(button => {
      button.classList.remove("active");
    });

    if (id === "worldCountries") {
      $("worldMarketNav").classList.add("active");
      loadWorldCountries();
    }

    if (id === "oilMarket") {
      $("oilMarketNav").classList.add("active");
      loadOilMarket();
    }
  }

  async function selectCountry(countryId, button, message) {
    if (!confirm("آیا مطمئنی می‌خواهی این کشور را انتخاب کنی؟")) {
      return;
    }

    button.disabled = true;
    button.textContent = "در حال ثبت...";

    try {
      const result = await api("/api/countries/select", {
        method: "POST",
        body: JSON.stringify({ countryId })
      });

      message.className = "wm-message wm-success";
      message.textContent =
        result.message || "کشور با موفقیت انتخاب شد.";

      button.textContent = "انتخاب شد";

      await loadWorldCountries();

    } catch (error) {
      message.className = "wm-message wm-error";
      message.textContent = error.message;

      button.disabled = false;
      button.textContent = "انتخاب کشور";
    }
  }

  async function loadWorldCountries() {
    const container = $("worldCountriesList");
    const message = $("worldCountriesMessage");
    if (!container) return;

    container.textContent = "در حال دریافت کشورها...";
    if (message) message.textContent = "";

    try {
      const result = await api("/api/countries");
      const countries = result.countries || [];

      container.innerHTML = "";

      if (!countries.length) {
        container.textContent = "کشوری در فهرست وجود ندارد.";
        return;
      }

      countries.forEach(country => {
        const card = document.createElement("div");
        card.className = "wm-card";

        const title = document.createElement("h3");
        title.textContent = (country.flag || "🌍") + " " + country.name;

        const owner = document.createElement("p");
        owner.className = "wm-muted";
        owner.textContent = country.ownerId
          ? "🔴 وضعیت: دارای مالک"
          : "🟢 وضعیت: آزاد";

        const population = document.createElement("p");
        population.className = "wm-muted";
        population.textContent = "جمعیت: " + number(country.population);

        const power = document.createElement("p");
        power.className = "wm-muted";
        power.textContent = "قدرت: " + number(country.power);

        const resources = document.createElement("p");
        resources.className = "wm-muted";
        resources.textContent =
          "منابع: " +
          (Array.isArray(country.resources)
            ? country.resources.join("، ")
            : "ثبت نشده");

        const tags = document.createElement("div");

        if (country.diamond) {
          const tag = document.createElement("span");
          tag.className = "wm-tag";
          tag.textContent = "💎 الماسی";
          tags.appendChild(tag);
        }

        if (country.vip) {
          const tag = document.createElement("span");
          tag.className = "wm-tag";
          tag.textContent = "⭐ VIP";
          tags.appendChild(tag);
        }

        if (country.controlsStrait) {
          const tag = document.createElement("span");
          tag.className = "wm-tag";
          tag.textContent = "🛢 دارای تنگه";
          tags.appendChild(tag);
        }

        if (country.hasOil) {
          const tag = document.createElement("span");
          tag.className = "wm-tag";
          tag.textContent = "نفت‌خیز";
          tags.appendChild(tag);
        }

        const price = document.createElement("p");
        price.className = "wm-price";
        price.textContent =
          country.claimPriceToman > 0
            ? number(country.claimPriceToman) + " تومان"
            : "رایگان";

        const actionMessage = document.createElement("div");
        actionMessage.className = "wm-message";

        const button = document.createElement("button");
        button.className = "wm-button";

        if (country.ownerId) {
          button.textContent = "دارای مالک";
          button.disabled = true;
        } else if (Number(country.claimPriceToman || 0) > 0) {
          button.textContent = "نیازمند پرداخت";
          button.disabled = true;
        } else {
          button.textContent = "انتخاب کشور";
          button.onclick = () =>
            selectCountry(country.id, button, actionMessage);
        }

        card.append(
          title,
          owner,
          population,
          power,
          resources,
          tags,
          price,
          button,
          actionMessage
        );

        container.appendChild(card);
      });

    } catch (error) {
      container.textContent = error.message;
    }
  }

  async function loadOilMarket() {
    const container = $("oilMarketInfo");
    if (!container) return;

    container.textContent = "در حال دریافت اطلاعات بازار...";

    try {
      const market = await api("/api/oil");
      container.innerHTML = "";

      const summary = document.createElement("div");
      summary.className = "wm-grid";

      const price = document.createElement("div");
      price.className = "wm-card";
      price.innerHTML = "<h3>قیمت هر واحد نفت</h3>";
      const priceValue = document.createElement("div");
      priceValue.className = "wm-price";
      priceValue.textContent = number(market.price);
      price.appendChild(priceValue);

      const stock = document.createElement("div");
      stock.className = "wm-card";
      stock.innerHTML = "<h3>موجودی بازار</h3>";
      const stockValue = document.createElement("div");
      stockValue.className = "wm-price";
      stockValue.textContent = number(market.totalStock);
      stock.appendChild(stockValue);

      const straits = document.createElement("div");
      straits.className = "wm-card";
      straits.innerHTML = "<h3>تنگه‌های دریایی</h3>";
      const straitValue = document.createElement("div");
      straitValue.className = "wm-price";
      straitValue.textContent = number((market.straits || []).length);
      straits.appendChild(straitValue);

      summary.append(price, stock, straits);
      container.appendChild(summary);

      const title = document.createElement("h3");
      title.className = "section-title";
      title.style.marginTop = "22px";
      title.textContent = "وضعیت تنگه‌ها";
      container.appendChild(title);

      const list = document.createElement("div");
      list.className = "wm-grid";

      if (!market.straits || !market.straits.length) {
        list.textContent = "هنوز تنگه‌ای ثبت نشده است.";
      } else {
        market.straits.forEach(strait => {
          const card = document.createElement("div");
          card.className = "wm-card";

          const name = document.createElement("h3");
          name.textContent = strait.name || "تنگه بدون نام";

          const status = document.createElement("p");
          status.className = strait.closed ? "wm-closed" : "wm-open";
          status.textContent = strait.closed ? "🔴 بسته" : "🟢 باز";

          card.append(name, status);
          list.appendChild(card);
        });
      }

      container.appendChild(list);

      const updated = document.createElement("p");
      updated.className = "wm-muted";
      updated.textContent = market.lastUpdated
        ? "آخرین بروزرسانی: " +
          new Date(market.lastUpdated).toLocaleString("fa-IR")
        : "هنوز بروزرسانی ثبت نشده است.";

      container.appendChild(updated);

    } catch (error) {
      container.textContent = error.message;
    }
  }

  async function buyOil() {
    const quantity = Number($("oilQuantity").value);
    const output = $("oilBuyMessage");

    output.textContent = "";

    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 100000) {
      output.textContent = "مقدار باید بین ۱ تا ۱۰۰۰۰۰ باشد.";
      output.className = "message wm-error";
      return;
    }

    const button = $("buyOilButton");
    button.disabled = true;

    try {
      const result = await api("/api/oil/buy", {
        method: "POST",
        body: JSON.stringify({ quantity })
      });

      const purchase = result.purchase || {};

      output.className = "message wm-success";
      output.textContent =
        (result.message || "خرید انجام شد.") +
        " | مقدار: " + number(purchase.quantity) +
        " | هزینه: " + number(purchase.totalCost) +
        " | نفت باقی‌مانده: " + number(purchase.remainingOil);

      await loadOilMarket();

    } catch (error) {
      output.className = "message wm-error";
      output.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  }

  function start() {
    addStyles();
    addNavigation();
    addSections();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
