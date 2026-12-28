
/* =====================================================
   MJK - Globe UI
   اتصال کره سه‌بعدی به سیستم انتخاب کشور
   حفظ منوها و امکانات قبلی
===================================================== */

(() => {
    "use strict";

    let selectedCountry = null;
    let countries = [];
    let currentUser = null;
    let globeConnected = false;

    function addGlobeSection() {
        const nav = document.querySelector(".nav");
        const main = document.querySelector(".main");

        if (!nav || !main) return;

        if (document.getElementById("globe-nav-button")) return;

        // افزودن گزینه جدید بدون حذف منوهای قبلی
        const button = document.createElement("button");
        button.id = "globe-nav-button";
        button.textContent = "🌍 کره زمین";

        button.addEventListener("click", () => {
            if (typeof window.showSection === "function") {
                window.showSection("globe", button);
            }

            setTimeout(() => {
                if (window.MJKGlobe) {
                    window.MJKGlobe.refresh();
                }
            }, 100);
        });

        nav.appendChild(button);

        // ساخت بخش کره
        const section = document.createElement("section");
        section.id = "globe";
        section.className = "section hidden";

        section.innerHTML = `
            <div class="globe-section">

                <header class="globe-header">
                    <div>
                        <h2>🌍 کره زمین سه‌بعدی</h2>
                        <div class="globe-subtitle">
                            روی کشور موردنظر کلیک کن
                        </div>
                    </div>

                    <span class="globe-status">
                        ● سیستم فعال
                    </span>
                </header>

                <div id="world-globe"></div>

                <div class="globe-controls-info">
                    <span>🖱️ چرخاندن: کشیدن</span>
                    <span>🔍 بزرگ‌نمایی: چرخ موس</span>
                    <span>📱 موبایل: لمس و حرکت</span>
                </div>

                <div class="globe-legend">
                    <div class="globe-legend-item">
                        <span class="globe-legend-dot globe-ally"></span>
                        متحد
                    </div>

                    <div class="globe-legend-item">
                        <span class="globe-legend-dot globe-enemy"></span>
                        دشمن
                    </div>

                    <div class="globe-legend-item">
                        <span class="globe-legend-dot globe-neutral"></span>
                        بی‌طرف
                    </div>
                </div>

                <div id="globe-country-info"
                     class="panel"
                     style="margin-top:20px">

                    <h3>🌍 اطلاعات کشور</h3>

                    <p id="globe-country-name">
                        برای مشاهده اطلاعات، روی یک کشور کلیک کن.
                    </p>

                    <p id="globe-country-status"></p>
                    <p id="globe-country-capital"></p>
                    <p id="globe-country-message"></p>

                </div>

            </div>
        `;

        const globalMessage =
            document.getElementById("globalMessage");

        if (globalMessage && globalMessage.parentNode === main) {
            main.insertBefore(section, globalMessage);
        } else {
            main.appendChild(section);
        }

        // بارگذاری CSS
        if (!document.querySelector("#globe-style")) {
            const css = document.createElement("link");

            css.id = "globe-style";
            css.rel = "stylesheet";
            css.href = "/css/globe.css";

            document.head.appendChild(css);
        }

        // بارگذاری موتور سه‌بعدی
        const script = document.createElement("script");

        script.src = "/js/globe.js";

        script.onload = () => {
            waitForGlobe();
        };

        script.onerror = () => {
            showMessage("بارگذاری کره زمین ناموفق بود.");
        };

        document.body.appendChild(script);
    }

    // منتظر آماده‌شدن موتور کره می‌مانیم
    function waitForGlobe() {
        let attempts = 0;

        const timer = setInterval(() => {
            attempts++;

            if (window.MJKGlobe) {
                clearInterval(timer);
                connectGlobe();
                return;
            }

            if (attempts >= 100) {
                clearInterval(timer);
                showMessage(
                    "کره آماده نشد. صفحه را دوباره بارگذاری کن."
                );
            }
        }, 200);
    }

    async function connectGlobe() {
        if (globeConnected) return;

        globeConnected = true;

        // دریافت اطلاعات کشورها و کاربر
        await refreshCountryData();

        // اتصال کلیک روی کره به سیستم انتخاب کشور
        window.MJKGlobe.setCountryClickHandler(
            handleCountryClick
        );

        console.log("MJK Globe Country System Connected");
    }

    async function refreshCountryData() {
        try {
            const [countryResponse, userResponse] =
                await Promise.all([
                    fetch("/api/countries", {
                        credentials: "same-origin"
                    }),

                    fetch("/api/auth/me", {
                        credentials: "same-origin"
                    })
                ]);

            if (!countryResponse.ok) {
                throw new Error("دریافت کشورها ناموفق بود.");
            }

            const countryData = await countryResponse.json();

            countries = countryData.countries || [];

            if (userResponse.ok) {
                const userData = await userResponse.json();
                currentUser = userData.user || null;
            }

            window.MJKGlobe.setCountries(countries);

        } catch (error) {
            console.error("Globe country data:", error);
            showMessage(error.message);
        }
    }

    // واکنش به کلیک روی کشور
    async function handleCountryClick(info) {
        if (!info) return;

        selectedCountry = info;

        const name = document.getElementById(
            "globe-country-name"
        );

        const status = document.getElementById(
            "globe-country-status"
        );

        const capital = document.getElementById(
            "globe-country-capital"
        );

        const message = document.getElementById(
            "globe-country-message"
        );

        name.textContent =
            (info.flag || "🌍") + " " + info.name;

        capital.textContent = info.capital
            ? "پایتخت: " + info.capital
            : "";

        message.textContent = "";

        const country = countries.find(
            item => item.id === info.id
        );

        if (!country) {
            status.textContent =
                "این کشور در فهرست کشورهای بازی موجود نیست.";
            return;
        }

        // اگر قبلاً کشور انتخاب کرده‌ای
        if (currentUser && currentUser.countryId) {
            if (currentUser.countryId === info.id) {
                status.textContent =
                    "این کشور متعلق به حساب خودت است.";
            } else {
                status.textContent =
                    "قبلاً یک کشور انتخاب کرده‌ای و نمی‌توانی کشور دیگری بگیری.";
            }

            return;
        }

        // اگر کشور متعلق به بازیکن دیگری است
        if (country.ownerId) {
            status.textContent =
                "🔒 این کشور قبلاً انتخاب شده است.";

            return;
        }

        status.textContent =
            "🟢 این کشور آزاد است.";

        message.textContent =
            "در حال ثبت انتخاب کشور...";

        await registerCountry(info.id);
    }

    // ثبت انتخاب با همان API قبلی بازی
    async function registerCountry(countryId) {
        if (!countryId) return;

        try {
            const response = await fetch(
                "/api/countries/select",
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    credentials: "same-origin",

                    body: JSON.stringify({
                        countryId
                    })
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.message || "ثبت کشور ناموفق بود."
                );
            }

            showMessage(
                result.message || "کشور با موفقیت انتخاب شد."
            );

            // تازه‌سازی اطلاعات کاربر و کشورها
            if (typeof window.loadUser === "function") {
                await window.loadUser();
            }

            await refreshCountryData();

            if (typeof window.loadCountries === "function") {
                await window.loadCountries();
            }

            const country = countries.find(
                item => item.id === countryId
            );

            if (country) {
                document.getElementById(
                    "globe-country-name"
                ).textContent =
                    (country.flag || "🌍") + " " + country.name;

                document.getElementById(
                    "globe-country-status"
                ).textContent =
                    "✅ این کشور برای حساب تو ثبت شد.";
            }

            document.getElementById(
                "globe-country-message"
            ).textContent = "انتخاب با موفقیت انجام شد.";

        } catch (error) {
            showMessage(error.message);

            document.getElementById(
                "globe-country-message"
            ).textContent = error.message;

            await refreshCountryData();
        }
    }

    function showMessage(message) {
        const element = document.getElementById(
            "globe-country-message"
        );

        if (element) {
            element.textContent = message;
        }

        console.log("MJK Globe:", message);
    }

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            addGlobeSection,
            { once: true }
        );
    } else {
        addGlobeSection();
    }

})();
