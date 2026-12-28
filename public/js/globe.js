
/* =====================================================
   MJK - 3D Interactive Earth
   قابلیت جدید کره زمین؛ بدون حذف امکانات قبلی بازی
===================================================== */

(() => {
    "use strict";

    const CONFIG = {
        containerId: "world-globe",
        textureUrl:
            "https://threejs.org/examples/textures/land_ocean_ice_cloud_2048.jpg",
        threeJsUrl:
            "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"
    };

    let scene;
    let camera;
    let renderer;
    let globe;
    let animationFrame;
    let isDragging = false;
    let previousPointer = { x: 0, y: 0 };
    let markers = [];
    let routes = [];

    function loadScript(url) {
        return new Promise((resolve, reject) => {
            const script = document.createElement("script");
            script.src = url;
            script.onload = resolve;
            script.onerror = () => reject(
                new Error("بارگذاری کتابخانه سه‌بعدی ناموفق بود.")
            );
            document.head.appendChild(script);
        });
    }

    async function init() {
        const container = document.getElementById(
            CONFIG.containerId
        );

        // تا زمانی که بخش کره به صفحه اضافه نشده،
        // هیچ تغییری در صفحه اصلی ایجاد نمی‌شود.
        if (!container) return;

        try {
            if (!window.THREE) {
                await loadScript(CONFIG.threeJsUrl);
            }

            createScene(container);
            createEarth();
            createStars();
            addControls(container);
            resize(container);

            window.addEventListener("resize", () => {
                resize(container);
            });

            animate();

            // امکان اتصال اطلاعات بازی در مرحله بعد
            window.MJKGlobe = {
                addMarker,
                addRoute,
                clearMarkers,
                clearRoutes,
                refresh: () => {
                    createStars();
                }
            };

        } catch (error) {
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
            container.clientWidth,
            container.clientHeight
        );

        container.innerHTML = "";
        container.appendChild(renderer.domElement);

        renderer.domElement.style.width = "100%";
        renderer.domElement.style.height = "100%";
        renderer.domElement.style.display = "block";
        renderer.domElement.style.cursor = "grab";

        const ambientLight = new THREE.AmbientLight(
            0xffffff,
            1.1
        );

        scene.add(ambientLight);

        const sunLight = new THREE.DirectionalLight(
            0xffffff,
            1.5
        );

        sunLight.position.set(5, 3, 5);
        scene.add(sunLight);
    }

    function createEarth() {
        const geometry = new THREE.SphereGeometry(
            1,
            96,
            96
        );

        const loader = new THREE.TextureLoader();

        loader.load(
            CONFIG.textureUrl,
            texture => {
                texture.colorSpace = THREE.SRGBColorSpace;

                const material = new THREE.MeshPhongMaterial({
                    map: texture,
                    shininess: 12
                });

                globe = new THREE.Mesh(geometry, material);
                scene.add(globe);

                addAtmosphere();
            },
            undefined,
            () => {
                const material = new THREE.MeshPhongMaterial({
                    color: 0x1764a5,
                    shininess: 25,
                    wireframe: false
                });

                globe = new THREE.Mesh(geometry, material);
                scene.add(globe);

                addAtmosphere();
            }
        );
    }

    function addAtmosphere() {
        const atmosphereGeometry = new THREE.SphereGeometry(
            1.025,
            64,
            64
        );

        const atmosphereMaterial = new THREE.MeshBasicMaterial({
            color: 0x238bff,
            transparent: true,
            opacity: 0.13,
            side: THREE.BackSide
        });

        const atmosphere = new THREE.Mesh(
            atmosphereGeometry,
            atmosphereMaterial
        );

        scene.add(atmosphere);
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

        canvas.addEventListener("pointerup", () => {
            isDragging = false;
            canvas.style.cursor = "grab";
        });

        canvas.addEventListener("pointercancel", () => {
            isDragging = false;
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

    function resize(container) {
        if (!renderer || !camera) return;

        const width = container.clientWidth;
        const height = container.clientHeight;

        if (!width || !height) return;

        camera.aspect = width / height;
        camera.updateProjectionMatrix();

        renderer.setSize(width, height);
    }

    // تبدیل مختصات جغرافیایی به موقعیت روی کره
    function geoToVector(latitude, longitude, radius = 1.015) {
        const lat = THREE.MathUtils.degToRad(latitude);
        const lon = THREE.MathUtils.degToRad(longitude);

        return new THREE.Vector3(
            -radius * Math.cos(lat) * Math.sin(lon),
            radius * Math.sin(lat),
            radius * Math.cos(lat) * Math.cos(lon)
        );
    }

    // افزودن نشانگر کشور یا نقطه روی نقشه
    function addMarker(data) {
        if (!globe || !data) return;

        const { latitude, longitude, color = 0x35d7ff } = data;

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

    // افزودن مسیر نمایشی بین دو نقطه
    function addRoute(data) {
        if (!globe || !data) return;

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
        animationFrame = requestAnimationFrame(animate);

        if (globe && !isDragging) {
            globe.rotation.y += 0.0007;
        }

        renderer.render(scene, camera);
    }

    document.addEventListener("DOMContentLoaded", init);

})();
