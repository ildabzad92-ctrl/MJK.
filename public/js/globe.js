
/* =====================================================
   MJK - 3D Interactive Earth
   حفظ امکانات قبلی + مرز کشورها + تشخیص کلیک
===================================================== */

(() => {
    "use strict";

    const CONFIG = {
        containerId: "world-globe",
        textureUrl:
            "https://threejs.org/examples/textures/land_ocean_ice_cloud_2048.jpg",
        threeJsUrl:
            "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js",
        geoJsonUrl:
            "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson"
    };

    const COUNTRY_NAMES = {
        "Iran": "ایران",
        "Germany": "آلمان",
        "France": "فرانسه",
        "Japan": "ژاپن",
        "China": "چین",
        "Russia": "روسیه",
        "United States of America": "آمریکا",
        "United States": "آمریکا",
        "United Kingdom": "بریتانیا",
        "Turkey": "ترکیه",
        "Türkiye": "ترکیه",
        "Saudi Arabia": "عربستان سعودی",
        "India": "هند",
        "Italy": "ایتالیا",
        "Canada": "کانادا",
        "Brazil": "برزیل",
        "Australia": "استرالیا",
        "South Korea": "کره جنوبی",
        "Egypt": "مصر",
        "Pakistan": "پاکستان",
        "United Arab Emirates": "امارات متحده عربی",
        "Azerbaijan": "آذربایجان"
    };

    const COUNTRY_IDS = {
        "ایران": "country_001",
        "آلمان": "country_002",
        "فرانسه": "country_003",
        "ژاپن": "country_004",
        "چین": "country_005",
        "روسیه": "country_006",
        "آمریکا": "country_007",
        "بریتانیا": "country_008",
        "ترکیه": "country_009",
        "عربستان سعودی": "country_010",
        "هند": "country_011",
        "ایتالیا": "country_012",
        "کانادا": "country_013",
        "برزیل": "country_014",
        "استرالیا": "country_015",
        "کره جنوبی": "country_016",
        "مصر": "country_017",
        "پاکستان": "country_018",
        "امارات متحده عربی": "country_019",
        "آذربایجان": "country_020"
    };

    let scene;
    let camera;
    let renderer;
    let globe;

    let isDragging = false;
    let pointerStart = null;
    let previousPointer = { x: 0, y: 0 };

    let markers = [];
    let routes = [];
    let borderLines = [];

    let initialized = false;
    let countryFeatures = [];
    let gameCountries = [];
    let countryClickHandler = null;

    const raycaster = {
        current: null
    };

    function loadScript(url) {
        return new Promise((resolve, reject) => {
            const script = document.createElement("script");
            script.src = url;
            script.onload = resolve;
            script.onerror = () =>
                reject(new Error("بارگذاری Three.js ناموفق بود."));
            document.head.appendChild(script);
        });
    }

    async function init() {
        if (initialized) return;

        const container = document.getElementById(CONFIG.containerId);
        if (!container) return;

        try {
            if (!window.THREE) {
                await loadScript(CONFIG.threeJsUrl);
            }

            initialized = true;

            raycaster.current = new THREE.Raycaster();

            createScene(container);
            createEarth();
            createStars();
            addControls(container);
            resize(container);

            window.addEventListener("resize", () => {
                resize(container);
            });

            window.MJKGlobe = {
                addMarker,
                addRoute,
                clearMarkers,
                clearRoutes,
                refresh: () => {
                    resize(container);
                    createStars();
                },
                setCountries,
                setCountryClickHandler
            };

            loadCountryBoundaries();
            animate();

        } catch (error) {
            initialized = false;
            console.error("MJK Globe:", error);

            container.innerHTML =
                '<p style="color:#ff7777;text-align:center;padding:30px">' +
                "بارگذاری کره زمین ناموفق بود. اتصال اینترنت را بررسی کنید." +
                "</p>";
        }
    }

    function createScene(container) {
        scene = new THREE.Scene();
        scene.background = new THREE.Color(0x050b18);

        camera = new THREE.PerspectiveCamera(
            45,
            container.clientWidth / container.clientHeight,
            0.1,
            1000
        );

        camera.position.z = 3.2;

        renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: false
        });

        renderer.setPixelRatio(
            Math.min(window.devicePixelRatio || 1, 2)
        );

        renderer.setSize(
            container.clientWidth || 600,
            container.clientHeight || 440
        );

        container.innerHTML = "";
        container.appendChild(renderer.domElement);

        renderer.domElement.style.width = "100%";
        renderer.domElement.style.height = "100%";
        renderer.domElement.style.display = "block";
        renderer.domElement.style.cursor = "grab";
        renderer.domElement.style.touchAction = "none";

        scene.add(
            new THREE.AmbientLight(0xffffff, 1.1)
        );

        const sunLight = new THREE.DirectionalLight(
            0xffffff,
            1.5
        );

        sunLight.position.set(5, 3, 5);
        scene.add(sunLight);
    }

    function createEarth() {
        const geometry = new THREE.SphereGeometry(1, 96, 96);
        const loader = new THREE.TextureLoader();

        loader.load(
            CONFIG.textureUrl,

            texture => {
                if (THREE.SRGBColorSpace) {
                    texture.colorSpace = THREE.SRGBColorSpace;
                } else if (THREE.sRGBEncoding) {
                    texture.encoding = THREE.sRGBEncoding;
                }

                const material = new THREE.MeshPhongMaterial({
                    map: texture,
                    shininess: 12
                });

                addEarthMesh(geometry, material);
            },

            undefined,

            error => {
                console.error("Earth texture failed:", error);

                const material = new THREE.MeshPhongMaterial({
                    color: 0x1764a5,
                    shininess: 25
                });

                addEarthMesh(geometry, material);
            }
        );
    }

    function addEarthMesh(geometry, material) {
        if (globe) return;

        globe = new THREE.Mesh(geometry, material);
        scene.add(globe);

        addAtmosphere();

        if (countryFeatures.length) {
            drawCountryBorders();
        }
    }

    function addAtmosphere() {
        const geometry = new THREE.SphereGeometry(1.025, 64, 64);

        const material = new THREE.MeshBasicMaterial({
            color: 0x238bff,
            transparent: true,
            opacity: 0.13,
            side: THREE.BackSide
        });

        scene.add(new THREE.Mesh(geometry, material));
    }

    function createStars() {
        const positions = [];

        for (let i = 0; i < 1800; i++) {
            positions.push(
                (Math.random() - 0.5) * 80,
                (Math.random() - 0.5) * 80,
                (Math.random() - 0.5) * 80
            );
        }

        const geometry = new THREE.BufferGeometry();

        geometry.setAttribute(
            "position",
            new THREE.Float32BufferAttribute(positions, 3)
        );

        const material = new THREE.PointsMaterial({
            color: 0xffffff,
            size: 0.035
        });

        scene.add(new THREE.Points(geometry, material));
    }

    function addControls(container) {
        const canvas = renderer.domElement;

        canvas.addEventListener("pointerdown", event => {
            isDragging = true;

            pointerStart = {
                x: event.clientX,
                y: event.clientY
            };

            previousPointer.x = event.clientX;
            previousPointer.y = event.clientY;

            canvas.style.cursor = "grabbing";

            canvas.setPointerCapture(event.pointerId);
        });

        canvas.addEventListener("pointermove", event => {
            if (!isDragging || !globe) return;

            const deltaX =
                event.clientX - previousPointer.x;

            const deltaY =
                event.clientY - previousPointer.y;

            globe.rotation.y += deltaX * 0.005;
            globe.rotation.x += deltaY * 0.005;

            previousPointer.x = event.clientX;
            previousPointer.y = event.clientY;
        });

        canvas.addEventListener("pointerup", event => {
            if (!isDragging) return;

            const moved = pointerStart
                ? Math.hypot(
                    event.clientX - pointerStart.x,
                    event.clientY - pointerStart.y
                )
                : 0;

            isDragging = false;
            canvas.style.cursor = "grab";

            // حرکت دادن کره به‌عنوان کلیک حساب نمی‌شود
            if (moved < 7) {
                detectCountryClick(event);
            }

            pointerStart = null;
        });

        canvas.addEventListener("pointercancel", () => {
            isDragging = false;
            pointerStart = null;
            canvas.style.cursor = "grab";
        });

        canvas.addEventListener("wheel", event => {
            event.preventDefault();

            camera.position.z += event.deltaY * 0.002;

            camera.position.z = Math.max(
                1.5,
                Math.min(6, camera.position.z)
            );
        }, { passive: false });
    }

    function detectCountryClick(event) {
        if (!globe || !raycaster.current) return;

        const canvas = renderer.domElement;
        const rect = canvas.getBoundingClientRect();

        const mouse = new THREE.Vector2(
            ((event.clientX - rect.left) / rect.width) * 2 - 1,
            -((event.clientY - rect.top) / rect.height) * 2 + 1
        );

        raycaster.current.setFromCamera(mouse, camera);

        const hits = raycaster.current.intersectObject(globe);

        if (!hits.length) return;

        const localPoint = globe.worldToLocal(
            hits[0].point.clone()
        );

        const radius = localPoint.length();

        const latitude = THREE.MathUtils.radToDeg(
            Math.asin(localPoint.y / radius)
        );

        const longitude = THREE.MathUtils.radToDeg(
            Math.atan2(-localPoint.x, localPoint.z)
        );

        const feature = findCountryAt(longitude, latitude);

        if (!feature) return;

        const properties = feature.properties || {};

        const englishName =
            properties.ADMIN ||
            properties.NAME ||
            properties.name ||
            "";

        const persianName =
            COUNTRY_NAMES[englishName] || englishName;

        const gameCountry = gameCountries.find(country => {
            return (
                country.name === persianName ||
                country.id === COUNTRY_IDS[persianName]
            );
        });

        const countryInfo = {
            id: gameCountry?.id || COUNTRY_IDS[persianName] || null,
            name: gameCountry?.name || persianName,
            flag: gameCountry?.flag || "",
            capital: gameCountry?.capital || "",
            ownerId: gameCountry?.ownerId ?? null,
            englishName,
            latitude,
            longitude,
            available: gameCountry
                ? !gameCountry.ownerId
                : null
        };

        if (typeof countryClickHandler === "function") {
            countryClickHandler(countryInfo);
        }

        window.dispatchEvent(
            new CustomEvent("mjk:countryclick", {
                detail: countryInfo
            })
        );
    }

    async function loadCountryBoundaries() {
        try {
            const response = await fetch(CONFIG.geoJsonUrl);

            if (!response.ok) {
                throw new Error("دریافت مرز کشورها ناموفق بود.");
            }

            const data = await response.json();

            countryFeatures = data.features || [];

            if (globe) {
                drawCountryBorders();
            }

        } catch (error) {
            console.error("MJK Country Borders:", error);
        }
    }

    function drawCountryBorders() {
        if (!globe || !countryFeatures.length) return;

        borderLines.forEach(line => {
            globe.remove(line);
            line.geometry.dispose();
            line.material.dispose();
        });

        borderLines = [];

        countryFeatures.forEach(feature => {
            const geometry = feature.geometry;
            if (!geometry) return;

            const polygons =
                geometry.type === "Polygon"
                    ? [geometry.coordinates]
                    : geometry.type === "MultiPolygon"
                        ? geometry.coordinates
                        : [];

            polygons.forEach(polygon => {
                polygon.forEach(ring => {
                    const points = ring.map(point =>
                        geoToVector(point[1], point[0], 1.003)
                    );

                    if (points.length < 2) return;

                    const lineGeometry =
                        new THREE.BufferGeometry().setFromPoints(points);

                    const lineMaterial =
                        new THREE.LineBasicMaterial({
                            color: 0x8bcfff,
                            transparent: true,
                            opacity: 0.65
                        });

                    const line = new THREE.Line(
                        lineGeometry,
                        lineMaterial
                    );

                    globe.add(line);
                    borderLines.push(line);
                });
            });
        });
    }

    function findCountryAt(longitude, latitude) {
        for (const feature of countryFeatures) {
            const geometry = feature.geometry;
            if (!geometry) continue;

            const polygons =
                geometry.type === "Polygon"
                    ? [geometry.coordinates]
                    : geometry.type === "MultiPolygon"
                        ? geometry.coordinates
                        : [];

            for (const polygon of polygons) {
                if (!polygon.length) continue;

                const insideOuter = pointInRing(
                    longitude,
                    latitude,
                    polygon[0]
                );

                if (!insideOuter) continue;

                let insideHole = false;

                for (let i = 1; i < polygon.length; i++) {
                    if (
                        pointInRing(
                            longitude,
                            latitude,
                            polygon[i]
                        )
                    ) {
                        insideHole = true;
                        break;
                    }
                }

                if (!insideHole) return feature;
            }
        }

        return null;
    }

    function pointInRing(longitude, latitude, ring) {
        let inside = false;

        for (
            let i = 0, j = ring.length - 1;
            i < ring.length;
            j = i++
        ) {
            const xi = ring[i][0];
            const yi = ring[i][1];
            const xj = ring[j][0];
            const yj = ring[j][1];

            const crosses =
                (yi > latitude) !== (yj > latitude) &&
                longitude <
                    ((xj - xi) * (latitude - yi)) /
                    ((yj - yi) || 0.0000001) + xi;

            if (crosses) inside = !inside;
        }

        return inside;
    }

    function setCountries(countries) {
        gameCountries = Array.isArray(countries)
            ? countries
            : [];
    }

    function setCountryClickHandler(callback) {
        countryClickHandler =
            typeof callback === "function"
                ? callback
                : null;
    }

    function resize(container) {
        if (!renderer || !camera) return;

        const width = container.clientWidth;
        const height = container.clientHeight;

        if (!width || !height) return;

        camera.aspect = width / height;
        camera.updateProjectionMatrix();

        renderer.setSize(width, height);
    }

    function geoToVector(
        latitude,
        longitude,
        radius = 1.015
    ) {
        const lat = THREE.MathUtils.degToRad(latitude);
        const lon = THREE.MathUtils.degToRad(longitude);

        return new THREE.Vector3(
            -radius * Math.cos(lat) * Math.sin(lon),
            radius * Math.sin(lat),
            radius * Math.cos(lat) * Math.cos(lon)
        );
    }

    function addMarker(data) {
        if (!globe || !data) return;

        const {
            latitude,
            longitude,
            color = 0x35d7ff
        } = data;

        if (
            !Number.isFinite(latitude) ||
            !Number.isFinite(longitude)
        ) return;

        const geometry = new THREE.SphereGeometry(
            0.014,
            12,
            12
        );

        const material = new THREE.MeshBasicMaterial({
            color
        });

        const marker = new THREE.Mesh(geometry, material);

        marker.position.copy(
            geoToVector(latitude, longitude)
        );

        marker.userData = data;

        globe.add(marker);
        markers.push(marker);

        return marker;
    }

    function addRoute(data) {
        if (!globe || !data || !data.from || !data.to) {
            return;
        }

        const start = geoToVector(
            data.from.latitude,
            data.from.longitude,
            1.01
        );

        const end = geoToVector(
            data.to.latitude,
            data.to.longitude,
            1.01
        );

        const middle = start.clone()
            .add(end)
            .multiplyScalar(0.5)
            .normalize()
            .multiplyScalar(1.2);

        const curve = new THREE.QuadraticBezierCurve3(
            start,
            middle,
            end
        );

        const points = curve.getPoints(80);

        const geometry = new THREE.BufferGeometry()
            .setFromPoints(points);

        const material = new THREE.LineBasicMaterial({
            color: data.color || 0x36d7ff,
            transparent: true,
            opacity: 0.85
        });

        const line = new THREE.Line(geometry, material);

        globe.add(line);
        routes.push(line);

        return line;
    }

    function clearMarkers() {
        markers.forEach(marker => {
            globe.remove(marker);
            marker.geometry.dispose();
            marker.material.dispose();
        });

        markers = [];
    }

    function clearRoutes() {
        routes.forEach(route => {
            globe.remove(route);
            route.geometry.dispose();
            route.material.dispose();
        });

        routes = [];
    }

    function animate() {
        requestAnimationFrame(animate);

        if (globe && !isDragging) {
            globe.rotation.y += 0.0007;
        }

        if (renderer && scene && camera) {
            renderer.render(scene, camera);
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            init,
            { once: true }
        );
    } else {
        init();
    }

})();
