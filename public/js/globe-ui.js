
/* MJK - Add Globe to Existing Game UI */
(() => {
    "use strict";

    function addGlobeSection() {
        const nav = document.querySelector(".nav");
        const main = document.querySelector(".main");

        if (!nav || !main) return;

        if (document.getElementById("globe-nav-button")) return;

        // افزودن گزینه جدید بدون حذف گزینه‌های قبلی
        const button = document.createElement("button");
        button.id = "globe-nav-button";
        button.textContent = "🌍 کره زمین";

        button.addEventListener("click", () => {
            if (typeof window.showSection === "function") {
                window.showSection("globe");
            }
        });

        nav.appendChild(button);

        // ساخت بخش مستقل کره زمین
        const section = document.createElement("section");
        section.id = "globe";
        section.className = "section hidden";

        section.innerHTML = `
            <div class="globe-section">
                <header class="globe-header">
                    <div>
                        <h2>🌍 کره زمین سه‌بعدی</h2>
                        <div class="globe-subtitle">
                            نقشه تعاملی جهان قدرت‌ها
                        </div>
                    </div>
                    <span class="globe-status">● سیستم فعال</span>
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
            </div>
        `;

        main.insertBefore(
            section,
            document.getElementById("globalMessage")
        );

        // بارگذاری ظاهر کره
        const css = document.createElement("link");
        css.rel = "stylesheet";
        css.href = "/css/globe.css";
        document.head.appendChild(css);

        // بارگذاری موتور سه‌بعدی پس از ساخته‌شدن بخش کره
        const script = document.createElement("script");
        script.src = "/js/globe.js";
        script.onload = () => {
            if (typeof window.MJKGlobe !== "undefined") {
                console.log("MJK Globe UI connected");
            }
        };

        document.body.appendChild(script);
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", addGlobeSection);
    } else {
        addGlobeSection();
    }
})();
