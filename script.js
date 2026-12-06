// --- 1. ASOSIY SAHNA VA RENDERER SOZLAMALARI ---
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); 
renderer.outputColorSpace = THREE.SRGBColorSpace; 
document.body.appendChild(renderer.domElement);

camera.position.z = 12;

// --- YERNI TINIQ KO'RSATISH UCHUN YORUG'LIK ---
const ambientLight = new THREE.AmbientLight(0xffffff, 1.2); 
scene.add(ambientLight);
const sunLight = new THREE.DirectionalLight(0xffffff, 2.5);
sunLight.position.set(5, 5, 5);
scene.add(sunLight);

// --- 2. FON YULDUZLARI ---
const starGeometry = new THREE.BufferGeometry();
const starPos = new Float32Array(3000 * 3);
for(let i=0; i<3000*3; i++) starPos[i] = (Math.random() - 0.5) * 150;
starGeometry.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
const stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({ color: 0xffffff, size: 0.05 }));
scene.add(stars);

// --- 3. METEORLAR ---
const createMeteorTexture = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 256, 512, 256);
    grad.addColorStop(0, 'rgba(0,150,255,0)');
    grad.addColorStop(0.3, 'rgba(0,150,255,0.2)');
    grad.addColorStop(0.6, 'rgba(0,200,255,0.7)');
    grad.addColorStop(1, 'rgba(255,255,255,1)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 240, 512, 40);
    const glow = ctx.createRadialGradient(480, 256, 0, 480, 256, 60);
    glow.addColorStop(0, 'white');
    glow.addColorStop(0.4, 'rgba(0,200,255,0.9)');
    glow.addColorStop(1, 'rgba(0,150,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(480, 256, 60, 0, Math.PI * 2); ctx.fill();
    return new THREE.CanvasTexture(canvas);
};

const meteorTexture = createMeteorTexture();
const meteorCount = 20;
const meteors = [];

for (let i = 0; i < meteorCount; i++) {
    const material = new THREE.SpriteMaterial({ map: meteorTexture, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const sprite = new THREE.Sprite(material);
    const m = { 
        sprite, 
        x: (Math.random() - 0.5) * 100, 
        y: (Math.random() - 0.5) * 100, 
        z: -10 - Math.random() * 20, 
        vel: Math.random() * 0.3 + 0.25, 
        length: 8 + Math.random() * 6 
    };
    sprite.position.set(m.x, m.y, m.z);
    sprite.scale.set(m.length * 4, m.length * 0.25, 1);
    meteors.push(m);
    scene.add(sprite);
}

// --- 4. YER SAYYORASI ---
const saturnGroup = new THREE.Group();
scene.add(saturnGroup);

const textureLoader = new THREE.TextureLoader();
const earthMap = textureLoader.load('https://raw.githubusercontent.com/mrdoob/three.js/master/examples/textures/planets/earth_atmos_2048.jpg', (texture) => {
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.colorSpace = THREE.SRGBColorSpace;
});

const planetGeo = new THREE.SphereGeometry(2, 128, 128); 
const planetMat = new THREE.MeshPhongMaterial({ 
    map: earthMap, 
    shininess: 15,
    transparent: true,
    opacity: 1
});
const planet = new THREE.Mesh(planetGeo, planetMat);
saturnGroup.add(planet);

// --- 5. ICHKI YULDUZLAR ---
const innerCount = 4500; 
const innerPos = new Float32Array(innerCount * 3);
const initialPos = new Float32Array(innerCount * 3); 
const targetExplosionPos = new Float32Array(innerCount * 3); 

for(let i=0; i<innerCount; i++) {
    const u = Math.random(), v = Math.random();
    const theta = 2 * Math.PI * u;
    const phi = Math.acos(2 * v - 1);
    const r = Math.random() * 0.22;
    const x = r * Math.sin(phi) * Math.cos(theta);
    const y = r * Math.sin(phi) * Math.sin(theta);
    const z = r * Math.cos(phi);

    innerPos[i*3] = initialPos[i*3] = x;
    innerPos[i*3+1] = initialPos[i*3+1] = y;
    innerPos[i*3+2] = initialPos[i*3+2] = z;

    targetExplosionPos[i*3] = x * 80;
    targetExplosionPos[i*3+1] = y * 80;
    targetExplosionPos[i*3+2] = z * 80;
}
const innerGeo = new THREE.BufferGeometry();
innerGeo.setAttribute('position', new THREE.BufferAttribute(innerPos, 3));
const innerMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.045, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
const innerStars = new THREE.Points(innerGeo, innerMat);
scene.add(innerStars);

// --- 6. MEDIAPIPE VA QO'L BOSHQARUVI ---
let isExploding = false;
let currentTargetZ = 12;
const animationSpeed = 0.02; 
const videoElement = document.querySelector('.input_video');
let prevHand = null;
let targetDeltaX = 0;
let targetDeltaY = 0;
const rotateAxisY = new THREE.Vector3(0, 1, 0);
const rotateAxisX = new THREE.Vector3(1, 0, 0);

// QO'L BOR YOKI YO'QLIGINI TEKSHIRUVCHI O'ZGARUVCHI
let isHandDetected = false; 

function onResults(results) {
    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        isHandDetected = true; // Qo'l ko'rindi
        const lm = results.multiHandLandmarks[0];
        if (prevHand) {
            targetDeltaX += (lm[9].x - prevHand.x) * 15;
            targetDeltaY += (lm[9].y - prevHand.y) * 15;
        }
        prevHand = { x: lm[9].x, y: lm[9].y };
        const dist = Math.sqrt(Math.pow(lm[4].x - lm[8].x, 2) + Math.pow(lm[4].y - lm[8].y, 2));
        if (dist > 0.15) currentTargetZ = 3.5;
        else if (dist < 0.06) currentTargetZ = 12;

        const isFullOpen = lm[8].y < lm[5].y && lm[12].y < lm[9].y && lm[16].y < lm[13].y && lm[20].y < lm[17].y;
        const isClosed = lm[8].y > lm[5].y && lm[12].y > lm[9].y;

        if (isFullOpen) isExploding = true;
        if (isClosed) isExploding = false;
    } else {
        isHandDetected = false; // Qo'l yo'q
        prevHand = null;
    }
}

const hands = new Hands({locateFile: (f) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${f}`});
hands.setOptions({ maxNumHands: 1, modelComplexity: 0, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
hands.onResults(onResults);
new Camera(videoElement, { onFrame: async () => await hands.send({image: videoElement}), width: 1280, height: 720 }).start();

// --- 7. ASOSIY ANIMATSIYA TSIKLI ---
function animate() { 
    requestAnimationFrame(animate); 
    
    stars.rotation.y += 0.0001; 
    innerStars.rotation.y += 0.001;
    innerStars.rotation.z += 0.0005;

    // Qo'l bilan boshqarilgandagi silliq aylanish
    const smoothFactor = 0.15; 
    const moveX = targetDeltaX * smoothFactor;
    const moveY = targetDeltaY * smoothFactor;
    
    saturnGroup.rotateOnWorldAxis(rotateAxisY, -moveX);
    saturnGroup.rotateOnWorldAxis(rotateAxisX, -moveY);
    
    targetDeltaX -= moveX;
    targetDeltaY -= moveY;

    // YERNING AVTOMATIK AYLANISHI (QO'L KO'RINMAGANDA)
    if (!isHandDetected) {
        saturnGroup.rotateOnWorldAxis(rotateAxisY, 0.002); // 0.002 - avtomatik aylanish tezligi
    }
    
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, currentTargetZ, animationSpeed);

    const posAttr = innerGeo.attributes.position.array;

    if (isExploding) {
        planetMat.opacity = THREE.MathUtils.lerp(planetMat.opacity, 0, animationSpeed * 3);
        innerMat.opacity = THREE.MathUtils.lerp(innerMat.opacity, 1, animationSpeed * 2);
        for(let i=0; i<innerCount * 3; i++) {
            posAttr[i] = THREE.MathUtils.lerp(posAttr[i], targetExplosionPos[i], animationSpeed);
        }
    } else {
        planetMat.opacity = THREE.MathUtils.lerp(planetMat.opacity, 1, animationSpeed);
        innerMat.opacity = THREE.MathUtils.lerp(innerMat.opacity, 0, animationSpeed * 3);
        for(let i=0; i<innerCount * 3; i++) {
            posAttr[i] = THREE.MathUtils.lerp(posAttr[i], initialPos[i], animationSpeed);
        }
    }

    planet.visible = planetMat.opacity > 0.005;
    innerGeo.attributes.position.needsUpdate = true;

    meteors.forEach(m => {
        m.x += m.vel; m.y += m.vel * 0.4;
        m.sprite.position.set(m.x, m.y, m.z);
        m.sprite.material.rotation = Math.atan2(0.4, 1);
        if (m.x > 50 || m.y > 50) {
            m.x = (Math.random() - 1.5) * 80; m.y = (Math.random() - 1.5) * 80;
            m.z = -10 - Math.random() * 10;
        }
    });

    renderer.render(scene, camera); 
}

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();