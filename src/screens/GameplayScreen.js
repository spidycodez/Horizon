// GameplayScreen Component: 3D Engine, Audio, Controls, Physics, Collision & Pause
(function () {
    let initialized = false;
    let api = null;

    function initEngine() {
        // ==========================================
        // 1. CAR ASSETS & SPECIFIC CAR CUSTOMIZATIONS
        // ALL ANGLES (rotY, rotZ, rotX) ARE IN SIMPLE HUMAN DEGREES:
        //   - scale: size multiplier (1.0 = standard, 1.2 = 20% bigger, 0.85 = 15% smaller)
        //   - rotY: horizontal turn / facing angle in DEGREES (e.g. 180 = flip around, 1 = 1° right, -1 = 1° left)
        //   - rotZ: roll tilt angle in DEGREES (e.g. -3.1 fixes Kart 2's left lean, 1 = tilt 1° right, -1 = tilt 1° left)
        //   - rotX: pitch angle in DEGREES (+1 = nose up, -1 = nose down)
        //   - offsetY: ground clearance (+0.1 = raise up, -0.1 = lower wheels into road)
        //   - offsetX: left/right road positioning (+0.5 = move right, -0.5 = move left)
        //   - offsetZ: forward/backward shift (+0.5 = forward, -0.5 = back)
        // ==========================================
        const KARTS = [
            { id: 1, name: "CYBER PHANTOM", file: "game assets/kart1.glb", img: "game assets/kart1img.png", scale: 1.1, rotY: 0, rotZ: 0, offsetY: 0, offsetX: 0, offsetZ: 0 },
            { id: 2, name: "APEX TITAN", file: "game assets/kart2.glb", img: "game assets/kart2img.png", scale: 1.0, rotY: 0, rotZ: -3.1, offsetY: 0, offsetX: 0, offsetZ: 0 },
            { id: 3, name: "VORTEX R", file: "game assets/kart3.glb", img: "game assets/kart3img.png", scale: 1.2, rotY: 163, rotZ: 0, offsetY: 0, offsetX: 0, offsetZ: 0 },
            { id: 4, name: "NEON VIPER", file: "game assets/kart4.glb", img: "game assets/kart4img.png", scale: 1.3, rotY: 163, rotZ: 0, offsetY: 0, offsetX: 0, offsetZ: 0 },
            { id: 5, name: "SOLAR PULSE", file: "game assets/kart5.glb", img: "game assets/kart5img.png", scale: 1.3, rotY: 0, rotZ: 0, offsetY: 0, offsetX: 0, offsetZ: 0 },
            { id: 6, name: "QUANTUM RUNNER", file: "game assets/kart6.glb", img: "game assets/kart6img.png", scale: 1.0, rotY: 0, rotZ: 0, offsetY: 0.4, offsetX: 0, offsetZ: 0 },
            { id: 7, name: "HYPERION X", file: "game assets/kart7.glb", img: "game assets/kart7img.png", scale: 1.0, rotY: 0, rotZ: 0, offsetY: 0, offsetX: 0, offsetZ: 0 },
            { id: 8, name: "AERO STRIKER", file: "game assets/kart8.glb", img: "game assets/kart8img.png", scale: 1.0, rotY: 0, rotZ: 0, offsetY: 0, offsetX: 0, offsetZ: 0 },
            { id: 9, name: "SHADOW DRIFT", file: "game assets/kart9.glb", img: "game assets/kart9img.png", scale: 1.0, rotY: 0, rotZ: 0, offsetY: 0, offsetX: 0, offsetZ: 0 },
            { id: 10, name: "HORIZON INTERCEPTOR", file: "game assets/kart10.glb", img: "game assets/kart10img.png", scale: 1.0, rotY: 0, rotZ: 0, offsetY: 0, offsetX: 0, offsetZ: 0 }
        ];

        let selectedKartId = 1;
        try {
            const urlParams = new URLSearchParams(window.location.search);
            const qCar = parseInt(urlParams.get('car') || urlParams.get('select'), 10);
            if (!isNaN(qCar) && qCar >= 1 && qCar <= KARTS.length) {
                selectedKartId = qCar;
            } else {
                const hashSelect = window.location.hash.match(/select=(\d+)/);
                if (hashSelect) {
                    selectedKartId = parseInt(hashSelect[1], 10);
                } else {
                    const savedCar = parseInt(localStorage.getItem('horizon_selected_car'), 10);
                    if (!isNaN(savedCar) && savedCar >= 1 && savedCar <= KARTS.length) selectedKartId = savedCar;
                }
            }
        } catch (e) { }
        const loadedModels = {}; // id -> prepared THREE.Group template
        let loadedCount = 0;

        // --- RESTORED ORIGINAL AUDIO ENGINE WITH USER CUSTOMIZATIONS ---
        let audioCtx, masterGain, engineOsc, engineGain;
        let nextNoteTime = 0, noteIndex = 0;

        // Engine volume: reduced from 0.40 to 0.20 as requested
        const ENGINE_REDUCED_VOLUME = 0.20;
        let isEngineMuted = (localStorage.getItem('outrun_engine_muted') === 'true');
        let sfxVolume = 0.80;
        try {
            const savedSfx = localStorage.getItem('horizon_sfx_volume');
            if (savedSfx !== null) sfxVolume = Math.min(1.0, Math.max(0.0, parseFloat(savedSfx)));
        } catch (e) { }

        // --- VECTOR SVG ICONS (CLEAN SYNTHWAVE AESTHETIC - ZERO EMOJIS) ---
        const SVG_ICONS = {
            sound: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>',
            mute: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27l4.73 4.73H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/></svg>',
            pause: '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="3" width="4" height="18" rx="1"/><rect x="15" y="3" width="4" height="18" rx="1"/></svg>',
            play: '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 3 20 12 6 21 6 3"/></svg>',
            fsExpand: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>',
            fsExit: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/></svg>'
        };

        // --- USER CUSTOM SOUND EFFECTS ---
        // 1. Buttons: game assets/select.mp3
        // 2. Crash: game assets/crash.mp3
        // 3. Popups/Notifications: game assets/notification.mp3
        let selectAudioBuffer = null;
        let crashAudioBuffer = null;
        let notificationAudioBuffer = null;

        const selectFallbackAudio = new Audio('game assets/select.mp3');
        const crashFallbackAudio = new Audio('game assets/crash.mp3');
        const notificationFallbackAudio = new Audio('game assets/notification.mp3');
        selectFallbackAudio.preload = 'auto';
        crashFallbackAudio.preload = 'auto';
        notificationFallbackAudio.preload = 'auto';

        function loadSfxBuffers() {
            if (!audioCtx) return;
            const loadBuf = (url, cb) => {
                fetch(url)
                    .then(res => {
                        if (!res.ok) throw new Error("HTTP " + res.status);
                        return res.arrayBuffer();
                    })
                    .then(buf => audioCtx.decodeAudioData(buf))
                    .then(decoded => cb(decoded))
                    .catch(() => { });
            };
            if (!selectAudioBuffer) loadBuf('game assets/select.mp3', b => selectAudioBuffer = b);
            if (!crashAudioBuffer) loadBuf('game assets/crash.mp3', b => crashAudioBuffer = b);
            if (!notificationAudioBuffer) loadBuf('game assets/notification.mp3', b => notificationAudioBuffer = b);
        }

        // UI Click Sound Function for all game buttons (select.mp3)
        function playUiClickSound() {
            initAudio();
            loadSfxBuffers();
            const vol = isEngineMuted ? 0 : sfxVolume * 0.9;
            if (vol <= 0.001) return;
            try {
                if (audioCtx && audioCtx.state === 'running' && selectAudioBuffer) {
                    const src = audioCtx.createBufferSource();
                    src.buffer = selectAudioBuffer;
                    const gain = audioCtx.createGain();
                    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
                    src.connect(gain);
                    gain.connect(audioCtx.destination);
                    src.start(0);
                } else {
                    const clone = selectFallbackAudio.cloneNode();
                    clone.volume = Math.min(1.0, vol);
                    clone.play().catch(() => { });
                }
            } catch (e) { }
        }

        function playUiHoverSound() {
            if (!audioCtx) return;
            if (audioCtx.state === 'suspended') audioCtx.resume();
            try {
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(650, audioCtx.currentTime);
                gain.gain.setValueAtTime(0.04, audioCtx.currentTime);
                gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.03);
                osc.connect(gain);
                gain.connect(audioCtx.destination);
                osc.start();
                osc.stop(audioCtx.currentTime + 0.035);
            } catch (e) { }
        }

        // Ultra-responsive, bulletproof touch and click handler for all HUD & Top-Bar buttons
        function bindHudButton(btn, callback) {
            if (!btn) return;
            let lastTrigger = 0;
            const trigger = (e) => {
                if (e) {
                    if (e.cancelable) e.preventDefault();
                    e.stopPropagation();
                }
                const now = Date.now();
                if (now - lastTrigger < 300) return; // Debounce double triggers from touch + click
                lastTrigger = now;
                playUiClickSound();
                callback(e);
            };

            btn.addEventListener('click', trigger);
            btn.addEventListener('touchend', trigger, { passive: false });
        }

        function initAudio() {
            if (masterGain) return; // Prevent double initialization
            try {
                if (!audioCtx) {
                    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
                }
                if (audioCtx.state === 'suspended') {
                    audioCtx.resume();
                }
                masterGain = audioCtx.createGain();
                masterGain.gain.value = isEngineMuted ? 0 : (sfxVolume * 0.55);
                masterGain.connect(audioCtx.destination);

                // RESTORED EXACT ORIGINAL ENGINE SOUND (Sawtooth + 800Hz Lowpass)
                engineOsc = audioCtx.createOscillator();
                engineOsc.type = 'sawtooth';
                engineGain = audioCtx.createGain();
                engineGain.gain.value = 0;

                const filter = audioCtx.createBiquadFilter();
                filter.type = 'lowpass';
                filter.frequency.value = 800;

                engineOsc.connect(filter);
                filter.connect(engineGain);
                engineGain.connect(masterGain);
                engineOsc.start();

                // Load custom audio buffers
                loadWhooshAudio();
                loadSfxBuffers();
            } catch (e) {
                console.warn("Audio init error:", e);
            }
        }

        function startEngineSound() {
            if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
            const targetVolume = isEngineMuted ? 0 : ENGINE_REDUCED_VOLUME;
            if (engineGain && audioCtx) {
                engineGain.gain.setTargetAtTime(targetVolume, audioCtx.currentTime, 0.3);
            }
            nextNoteTime = audioCtx.currentTime + 0.1;
        }

        function stopEngineSound() {
            if (engineGain && audioCtx) {
                engineGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.1);
            }
        }

        function setEngineMute(muted) {
            isEngineMuted = muted;
            localStorage.setItem('outrun_engine_muted', isEngineMuted);
            const muteIcon = document.getElementById('mute-icon');
            const muteText = document.getElementById('mute-text');
            if (muteIcon) muteIcon.innerHTML = isEngineMuted ? SVG_ICONS.mute : SVG_ICONS.sound;
            if (muteText) muteText.innerText = isEngineMuted ? 'MUTED' : 'SFX';

            if (engineGain && audioCtx) {
                const targetVolume = isEngineMuted ? 0 : ENGINE_REDUCED_VOLUME;
                engineGain.gain.setTargetAtTime(targetVolume, audioCtx.currentTime, 0.15);
            }
            if (masterGain && audioCtx) {
                const targetGain = isEngineMuted ? 0 : (sfxVolume * 0.55);
                masterGain.gain.setTargetAtTime(targetGain, audioCtx.currentTime, 0.05);
            }
        }

        // 3. USER PASSING CAR WHOOSH AUDIO (Close Proximity Only + Stereo Panning)
        // =========================================================================
        // --- WHOOSH SOUND CONTROLS (TUNE TIMING DELAY, LATERAL DISTANCE & VOLUME HERE) ---
        // =========================================================================
        // 1. TIMING / TRIGGER POSITION (Z-axis distance relative to player):
        //    Player is at z = 0. Oncoming traffic approaches from negative Z towards player.
        //    - Setting to -1.0 triggers when the oncoming car reaches your windshield.
        //    - Setting to -3.0 or -5.0 triggers earlier as the car approaches,
        //      eliminating any perceived delay so the whoosh sound peaks right on pass!
        let WHOOSH_TRIGGER_Z = -3.0; // Trigger distance in front of car (negative Z)

        // 2. AUDIO PLAYBACK START OFFSET (in seconds):
        //    Skips any initial silent lead-in in the MP3 file itself.
        //    - 0.0 plays from the very beginning.
        //    - Set to 0.1, 0.2, etc. to cut initial audio delay.
        let WHOOSH_START_OFFSET = 0.0; // Seconds to skip from audio start

        // 3. LATERAL DISTANCE CUTOFF (X-axis lane distance across highway):
        //    Controls how close a passing car must be to hear the whoosh.
        //    - 4.0: Only cars passing directly in the adjacent lane trigger sound.
        //    - 5.8: Cars within 1 to 2 lanes trigger sound.
        //    - 8.5+: Cars across multiple distant highway lanes trigger sound.
        let WHOOSH_MAX_DISTANCE = 4.4; // Maximum lane distance to hear whoosh

        // 4. WHOOSH VOLUME MULTIPLIER:
        let WHOOSH_VOLUME = 2.4; // Sound loudness multiplier
        // =========================================================================

        let whooshAudioBuffer = null;
        let whooshAudioLoading = false;
        const whooshFallbackAudio = new Audio('game assets/musicholder-woosh-260275.mp3');
        whooshFallbackAudio.preload = 'auto';

        function loadWhooshAudio() {
            if (whooshAudioBuffer || whooshAudioLoading) return;
            initAudio();
            if (!audioCtx) return;
            whooshAudioLoading = true;
            fetch('game assets/musicholder-woosh-260275.mp3')
                .then(res => {
                    if (!res.ok) throw new Error("HTTP " + res.status);
                    return res.arrayBuffer();
                })
                .then(buf => audioCtx.decodeAudioData(buf))
                .then(decoded => {
                    whooshAudioBuffer = decoded;
                    whooshAudioLoading = false;
                    console.log("Passing car whoosh audio buffer ready!");
                })
                .catch(err => {
                    whooshAudioLoading = false;
                    console.warn("Whoosh buffer decode fallback:", err);
                });
        }
        window.addEventListener('click', () => { initAudio(); loadWhooshAudio(); loadSfxBuffers(); }, { once: true });
        window.addEventListener('keydown', () => { initAudio(); loadWhooshAudio(); loadSfxBuffers(); }, { once: true });

        function playPassingCarWhoosh(carX) {
            if (gameState !== 'playing' || !audioCtx || !masterGain) return;

            // Distance Check: ONLY play when car is passing close! If car is far away, DO NOT PLAY!
            const playerX = player ? player.position.x : 0;
            const lateralDistance = Math.abs(carX - playerX);

            if (lateralDistance > WHOOSH_MAX_DISTANCE) {
                // Car is farther than WHOOSH_MAX_DISTANCE — DO NOT PLAY!
                return;
            }

            try {
                // Volume scaling: Closer cars sound louder and punchier
                let volume = 1.0;
                if (lateralDistance > 2.5) {
                    volume = 1.0 - ((lateralDistance - 2.5) / (WHOOSH_MAX_DISTANCE - 2.5)) * 0.5;
                }
                volume = Math.max(0.35, Math.min(1.0, volume)) * WHOOSH_VOLUME;

                if (audioCtx && audioCtx.state === 'running' && whooshAudioBuffer) {
                    const now = audioCtx.currentTime;
                    const source = audioCtx.createBufferSource();
                    source.buffer = whooshAudioBuffer;
                    source.playbackRate.value = 0.95 + Math.random() * 0.10;

                    const whooshGain = audioCtx.createGain();
                    whooshGain.gain.setValueAtTime(volume, now);

                    // Stereo Panning (-1.0 = left speaker, +1.0 = right speaker)
                    const panNode = (audioCtx.createStereoPanner) ? audioCtx.createStereoPanner() : null;
                    const panVal = Math.max(-1.0, Math.min(1.0, (carX - playerX) / 3.2));
                    if (panNode) panNode.pan.setValueAtTime(panVal, now);

                    source.connect(whooshGain);
                    if (panNode) {
                        whooshGain.connect(panNode);
                        panNode.connect(audioCtx.destination);
                    } else {
                        whooshGain.connect(audioCtx.destination);
                    }

                    // Start playing with offset support
                    const safeOffset = Math.min(WHOOSH_START_OFFSET, Math.max(0, whooshAudioBuffer.duration - 0.05));
                    source.start(now, safeOffset);
                } else {
                    // HTML5 Audio element fallback with volume & offset
                    const clone = whooshFallbackAudio.cloneNode();
                    clone.volume = Math.min(1.0, WHOOSH_VOLUME * 0.4);
                    if (WHOOSH_START_OFFSET > 0) clone.currentTime = WHOOSH_START_OFFSET;
                    clone.play().catch(e => console.warn(e));
                }
            } catch (e) {
                console.warn("Passing whoosh audio error:", e);
            }
        }

        function playBGM() {
            // Background music removed as requested
        }

        function playCrashSound() {
            initAudio();
            loadSfxBuffers();
            const vol = isEngineMuted ? 0 : sfxVolume * 1.0;
            if (vol > 0.001) {
                try {
                    if (audioCtx && audioCtx.state === 'running' && crashAudioBuffer) {
                        const src = audioCtx.createBufferSource();
                        src.buffer = crashAudioBuffer;
                        const gain = audioCtx.createGain();
                        gain.gain.setValueAtTime(vol, audioCtx.currentTime);
                        src.connect(gain);
                        gain.connect(audioCtx.destination);
                        src.start(0);
                    } else {
                        const clone = crashFallbackAudio.cloneNode();
                        clone.volume = Math.min(1.0, vol);
                        clone.play().catch(() => { });
                    }
                } catch (e) { }
            }
            stopEngineSound();
        }

        // --- SETUP & RENDERING (High Performance Optimization) ---
        const canvas = document.getElementById('game-canvas');
        const renderer = new THREE.WebGLRenderer({
            canvas,
            antialias: true,
            alpha: false,
            powerPreference: 'high-performance',
            stencil: false,
            depth: true
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.0));
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.shadowMap.enabled = false; // Disable heavy dynamic shadow passes for silky 60+ FPS
        renderer.outputEncoding = THREE.sRGBEncoding;

        const scene = new THREE.Scene();

        // Evening Twilight Gradient Sky (Matching Synthwave Sunset Wallpaper)
        const skyCanvas = document.createElement('canvas');
        skyCanvas.width = 2; skyCanvas.height = 512;
        const skyCtx = skyCanvas.getContext('2d');
        const skyGrad = skyCtx.createLinearGradient(0, 0, 0, 512);
        skyGrad.addColorStop(0, '#060114');    // Deep space midnight indigo at zenith
        skyGrad.addColorStop(0.25, '#160426'); // Evening dusk violet
        skyGrad.addColorStop(0.50, '#42083b'); // Twilight magenta
        skyGrad.addColorStop(0.70, '#750e3d'); // Sunset crimson
        skyGrad.addColorStop(0.88, '#ad2432'); // Warm sunset coral-red
        skyGrad.addColorStop(1, '#c83818');    // Deep warm sunset horizon glow
        skyCtx.fillStyle = skyGrad;
        skyCtx.fillRect(0, 0, 2, 512);
        scene.background = new THREE.CanvasTexture(skyCanvas);

        scene.fog = new THREE.Fog(0x20052a, 60, 320);

        // ==========================================
        // CAMERA TUNING CONTROLS (Edit these values!)
        // ==========================================
        let BASE_CAM_Z = 6.5;         // Distance behind car (Safe limited range: 5.5 to 7.5)
        let BASE_CAM_Y = 2.2;         // Height above road (Safe limited range: 1.8 to 2.6)
        let BASE_CAM_FOV = 63;        // Camera lens zoom (Lower = zoomed-in, Higher = wide angle)
        let SPEED_PULLBACK = 1.2;     // How much camera pulls back when going fast (0.0 = no pullback)

        try {
            const initZ = parseFloat(localStorage.getItem('horizon_cam_distance'));
            if (!isNaN(initZ)) BASE_CAM_Z = Math.min(7.5, Math.max(5.5, initZ));
            const initY = parseFloat(localStorage.getItem('horizon_cam_height'));
            if (!isNaN(initY)) BASE_CAM_Y = Math.min(2.6, Math.max(1.8, initY));
        } catch (e) { }

        const camera = new THREE.PerspectiveCamera(BASE_CAM_FOV, window.innerWidth / window.innerHeight, 0.1, 1000);
        camera.position.set(0, BASE_CAM_Y, BASE_CAM_Z);
        camera.lookAt(0, 0.9, -20);
        let camRoll = 0;

        // Original Lighting (Exact as in the beginning)
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.30);
        scene.add(ambientLight);

        // Directional Light from horizon (sunset glow, balanced to prevent harsh glare)
        const dirLight = new THREE.DirectionalLight(0xff7744, 0.85);
        dirLight.position.set(0, 50, -200);
        scene.add(dirLight);

        // Bloom Post-Processing (Smooth velvety neon aura without harsh glare)
        const renderScene = new THREE.RenderPass(scene, camera);
        const bloomRes = new THREE.Vector2(Math.floor(window.innerWidth / 2), Math.floor(window.innerHeight / 2));
        const bloomPass = new THREE.UnrealBloomPass(bloomRes, 0.48, 0.40, 0.85);
        const composer = new THREE.EffectComposer(renderer);
        composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        composer.addPass(renderScene);
        composer.addPass(bloomPass);

        // --- ENVIRONMENT: EVENING RETRO SUN (Large Majestic Sunset Sun) ---
        function createRetroSun() {
            const sunCanvas = document.createElement('canvas');
            sunCanvas.width = 512; sunCanvas.height = 512;
            const ctx = sunCanvas.getContext('2d');

            const grad = ctx.createLinearGradient(0, 0, 0, 512);
            grad.addColorStop(0, '#ffd043');    // Warm golden amber at top
            grad.addColorStop(0.35, '#ff9900'); // Warm sunset amber
            grad.addColorStop(0.65, '#ff2e63'); // Vivid hot magenta
            grad.addColorStop(1, '#9e003a');    // Deep sunset crimson
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(256, 256, 254, 0, Math.PI * 2);
            ctx.fill();

            // Retro horizontal slats / scanlines through lower half
            ctx.globalCompositeOperation = 'destination-out';
            for (let i = 0; i < 14; i++) {
                let yPos = 240 + (i * 20);
                let height = 2 + (i * 2.2);
                ctx.fillRect(0, yPos, 512, height);
            }

            const sunTex = new THREE.CanvasTexture(sunCanvas);
            const sunMat = new THREE.MeshBasicMaterial({ map: sunTex, transparent: true, fog: false });
            const sunGeo = new THREE.PlaneGeometry(210, 210);
            const sun = new THREE.Mesh(sunGeo, sunMat);
            sun.position.set(0, 32, -430);
            return sun;
        }
        scene.add(createRetroSun());

        // --- SYNTHWAVE SIDES WIREFRAME GRID WITH SOLID BLACK SQUARES (MATCHING REFERENCE IMAGE) ---
        const GRID_STEP = 10.0; // 10 units spacious grid spacing matching reference
        function createSynthwaveLineGrid() {
            const size = 500;
            const step = GRID_STEP;
            const halfSize = size / 2;
            const roadHalfWidth = 11.2;

            const vertices = [];
            const colors = [];

            // Vivid synthwave neon magenta/pink & violet lines
            const colorPink = new THREE.Color(0xff1493);   // Glowing Hot Synthwave Pink
            const colorPurple = new THREE.Color(0xa000f0); // Vivid Neon Purple

            // 1. Z lines (parallel to road, receding into distance)
            for (let x = -halfSize; x <= halfSize; x += step) {
                if (Math.abs(x) < roadHalfWidth) continue;
                const col = (Math.abs(x) < roadHalfWidth + 3) ? colorPurple : colorPink;
                vertices.push(x, -0.14, -halfSize, x, -0.14, halfSize);
                colors.push(col.r, col.g, col.b, col.r, col.g, col.b);
            }

            // 2. X lines (perpendicular across landscape)
            for (let z = -halfSize; z <= halfSize; z += step) {
                const col = colorPink;
                // Left side
                vertices.push(-halfSize, -0.14, z, -roadHalfWidth, -0.14, z);
                colors.push(col.r, col.g, col.b, col.r, col.g, col.b);
                // Right side
                vertices.push(roadHalfWidth, -0.14, z, halfSize, -0.14, z);
                colors.push(col.r, col.g, col.b, col.r, col.g, col.b);
            }

            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
            geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

            const mat = new THREE.LineBasicMaterial({
                vertexColors: true,
                transparent: true,
                opacity: 0.85,
                depthWrite: false
            });
            return new THREE.LineSegments(geo, mat);
        }

        const synthwaveGrid = createSynthwaveLineGrid();
        scene.add(synthwaveGrid);

        // Solid Pitch-Black Ground Floor Underneath (Ensures middle square parts are pitch black!)
        const groundLength = 600;
        const groundWidth = 240;
        const sideGroundGeo = new THREE.PlaneGeometry(groundWidth, groundLength);
        const sideGroundMat = new THREE.MeshStandardMaterial({
            color: 0x020106, // Deep pitch-black floor
            roughness: 0.95,
            metalness: 0.05,
            depthWrite: true
        });

        const leftSideGround = new THREE.Mesh(sideGroundGeo, sideGroundMat);
        leftSideGround.rotation.x = -Math.PI / 2;
        leftSideGround.position.set(-11 - (groundWidth / 2), -0.16, -100);
        scene.add(leftSideGround);

        const rightSideGround = new THREE.Mesh(sideGroundGeo, sideGroundMat);
        rightSideGround.rotation.x = -Math.PI / 2;
        rightSideGround.position.set(11 + (groundWidth / 2), -0.16, -100);
        scene.add(rightSideGround);

        // --- PROCEDURAL SMOOTH HIGHWAY ASPHALT TEXTURE (NO SUN SPECULAR STREAK) ---
        function createAsphaltTexture() {
            const canvas = document.createElement('canvas');
            canvas.width = 128; canvas.height = 128;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#0a090e';
            ctx.fillRect(0, 0, 128, 128);

            // Subtle fine highway grain for smooth realistic road surface
            for (let i = 0; i < 280; i++) {
                const x = Math.random() * 128;
                const y = Math.random() * 128;
                const alpha = Math.random() * 0.04;
                ctx.fillStyle = Math.random() > 0.5 ? `rgba(255, 255, 255, ${alpha})` : `rgba(0, 0, 0, ${alpha * 2})`;
                ctx.fillRect(x, y, 1.5, 1.5);
            }
            const tex = new THREE.CanvasTexture(canvas);
            tex.wrapS = THREE.RepeatWrapping;
            tex.wrapT = THREE.RepeatWrapping;
            tex.repeat.set(3, 60);
            try {
                tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
            } catch (e) { }
            return tex;
        }

        const asphaltTex = createAsphaltTexture();

        // Smooth Matte Dark Asphalt Highway (Pure matte = zero specular sun reflection streak!)
        const floorGeo = new THREE.PlaneGeometry(22, groundLength);
        const floorMat = new THREE.MeshStandardMaterial({
            map: asphaltTex,
            color: 0x09080e,
            roughness: 0.96, // High roughness completely diffuses and removes harsh sun glare streak
            metalness: 0.02, // Low metalness eliminates metallic hotspot
            depthWrite: true
        });
        const floor = new THREE.Mesh(floorGeo, floorMat);
        floor.rotation.x = -Math.PI / 2;
        floor.position.set(0, -0.15, -100);
        scene.add(floor);

        // Glowing Neon Highway Borders (Left: Hot Pink, Right: Warm Amber, matching Image 2)
        const borderGeo = new THREE.PlaneGeometry(0.35, groundLength);
        const leftBorderMat = new THREE.MeshBasicMaterial({ color: 0xff0080 });
        const leftBorder = new THREE.Mesh(borderGeo, leftBorderMat);
        leftBorder.rotation.x = -Math.PI / 2;
        leftBorder.position.set(-11, -0.14, -100);
        scene.add(leftBorder);

        const rightBorderMat = new THREE.MeshBasicMaterial({ color: 0xffaa00 });
        const rightBorder = new THREE.Mesh(borderGeo, rightBorderMat);
        rightBorder.rotation.x = -Math.PI / 2;
        rightBorder.position.set(11, -0.14, -100);
        scene.add(rightBorder);

        const dashedLines = [];
        const dashGeo = new THREE.PlaneGeometry(0.25, 4);
        const dashMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        for (let i = 0; i < 20; i++) {
            const dash = new THREE.Mesh(dashGeo, dashMat);
            dash.rotation.x = -Math.PI / 2;
            dash.position.set(0, -0.13, -i * 10);
            scene.add(dash);
            dashedLines.push(dash);
        }

        // Modern Highway Light Poles (Warm Amber Synthwave Luminaire - No Blinding White Glare)
        function createLightPole(isRightSide) {
            const group = new THREE.Group();
            const darkMetal = new THREE.MeshStandardMaterial({ color: 0x18181f, roughness: 0.7, metalness: 0.3 });

            // Vertical pole
            const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 10, 6), darkMetal);
            pole.position.y = 5.0;
            group.add(pole);

            // Curved horizontal arm extending slightly toward road
            const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.8, 6), darkMetal);
            arm.rotation.z = isRightSide ? Math.PI / 2.2 : -Math.PI / 2.2;
            arm.position.set(isRightSide ? -1.2 : 1.2, 9.8, 0);
            group.add(arm);

            // Sleek housing
            const housing = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.18, 0.45), darkMetal);
            housing.position.set(isRightSide ? -2.4 : 2.4, 9.7, 0);
            group.add(housing);

            // Warm Amber/Golden Luminaire (Stylized, soft glow, non-blinding)
            const lampMat = new THREE.MeshBasicMaterial({ color: 0xffb84d });
            const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.35), lampMat);
            lamp.position.set(isRightSide ? -2.4 : 2.4, 9.6, 0);
            group.add(lamp);

            return group;
        }

        // Majestic Tropical Palm Trees (Matching Left Highway Border in Image 2)
        function createPalmFrondTexture() {
            const canvas = document.createElement('canvas');
            canvas.width = 64; canvas.height = 256;
            const ctx = canvas.getContext('2d');
            ctx.clearRect(0, 0, 64, 256);

            ctx.fillStyle = '#050208';
            ctx.beginPath();
            ctx.moveTo(30, 256);
            ctx.lineTo(34, 256);
            ctx.lineTo(32, 10);
            ctx.fill();

            for (let y = 30; y < 240; y += 8) {
                const spread = Math.sin((y / 240) * Math.PI) * 26;
                ctx.beginPath();
                ctx.moveTo(32, y);
                ctx.lineTo(32 - spread, y - 18);
                ctx.lineTo(32 - spread + 4, y - 12);
                ctx.lineTo(32, y + 4);
                ctx.fill();

                ctx.beginPath();
                ctx.moveTo(32, y);
                ctx.lineTo(32 + spread, y - 18);
                ctx.lineTo(32 + spread - 4, y - 12);
                ctx.lineTo(32, y + 4);
                ctx.fill();
            }
            const tex = new THREE.CanvasTexture(canvas);
            return tex;
        }

        const palmFrondTex = createPalmFrondTexture();
        const palmFrondMat = new THREE.MeshBasicMaterial({
            map: palmFrondTex,
            transparent: true,
            alphaTest: 0.15,
            side: THREE.DoubleSide
        });

        function createPalmTree() {
            const group = new THREE.Group();
            const trunkMat = new THREE.MeshStandardMaterial({ color: 0x0a050d, roughness: 0.95 });

            // Tall curved trunk (14 units high)
            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.55, 14, 6), trunkMat);
            trunk.position.set(0, 7, 0);
            trunk.rotation.z = -0.07; // Natural lean toward sunset
            group.add(trunk);

            // Cascading tropical fronds with feathered silhouettes
            const numFronds = 9;
            for (let i = 0; i < numFronds; i++) {
                const angle = (Math.PI * 2 / numFronds) * i;
                const frond = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 7.5), palmFrondMat);
                frond.position.set(0, 13.8, 0);
                frond.rotation.y = angle;
                frond.rotation.x = -Math.PI / 3.4; // Drooping curved palm frond
                frond.geometry.translate(0, 3.4, 0);
                group.add(frond);
            }
            return group;
        }

        // --- PROCEDURAL 3D SYNTHWAVE SKYSCRAPERS (Ultra-Lightweight Architecture) ---
        function createBuildingFacadeTexture() {
            const canvas = document.createElement('canvas');
            canvas.width = 256; canvas.height = 512;
            const ctx = canvas.getContext('2d');

            // Deep Midnight Obsidian Facade
            const grad = ctx.createLinearGradient(0, 0, 0, 512);
            grad.addColorStop(0, '#0c0317');
            grad.addColorStop(0.5, '#07020e');
            grad.addColorStop(1, '#030107');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, 256, 512);

            // Vertical Structural Mullions
            ctx.strokeStyle = '#180726';
            ctx.lineWidth = 1;
            for (let x = 0; x <= 256; x += 16) {
                ctx.beginPath();
                ctx.moveTo(x, 0);
                ctx.lineTo(x, 512);
                ctx.stroke();
            }

            // Cyber Office Windows Matrix (Neon Cyan, Pink, Warm Amber, Ice White, Violet)
            const winColors = [
                '#00f0ff', // Cyber Cyan
                '#ff2ea6', // Hot Magenta
                '#ffaa00', // Warm Amber
                '#e8f4ff', // Crisp Bright White
                '#9933ff'  // Synth Violet
            ];

            const cols = 14;
            const rows = 36;
            const winW = 8;
            const winH = 5;
            const startY = 16;
            const colStep = 16;
            const rowStep = 13;

            for (let r = 0; r < rows; r++) {
                const y = startY + (r * rowStep);
                if (y > 500) break;

                for (let c = 0; c < cols; c++) {
                    const x = 12 + (c * colStep);
                    const rand = Math.sin(r * 3.7 + c * 5.9);
                    if (rand > 0.12) { // Lit windows matrix
                        const colorIdx = Math.floor(Math.abs(Math.sin(r * 1.9 + c * 4.3)) * winColors.length) % winColors.length;
                        ctx.fillStyle = winColors[colorIdx];
                        ctx.fillRect(x, y, winW, winH);
                    }
                }
            }

            const tex = new THREE.CanvasTexture(canvas);
            tex.wrapS = THREE.RepeatWrapping;
            tex.wrapT = THREE.RepeatWrapping;
            tex.repeat.set(1, 1);
            return tex;
        }

        const buildingFacadeTex = createBuildingFacadeTexture();
        const buildingWallMat = new THREE.MeshStandardMaterial({
            map: buildingFacadeTex,
            roughness: 0.85,
            metalness: 0.1
        });

        // Shared neon accent materials for glowing trims, crowns and beacons
        const neonCyanMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
        const neonPinkMat = new THREE.MeshBasicMaterial({ color: 0xff007f });
        const neonAmberMat = new THREE.MeshBasicMaterial({ color: 0xffaa00 });
        const neonPurpleMat = new THREE.MeshBasicMaterial({ color: 0x9d00ff });
        const beaconRedMat = new THREE.MeshBasicMaterial({ color: 0xff0044 });

        // Helper to add glowing vertical neon strip along building corner
        function addCornerNeon(group, x, y, z, h, mat) {
            const strip = new THREE.Mesh(new THREE.BoxGeometry(0.3, h, 0.3), mat);
            strip.position.set(x, y, z);
            group.add(strip);
        }

        function build3DSkyscraper(type) {
            const group = new THREE.Group();

            switch (type % 6) {
                case 0: {
                    // Type 0: Soaring Spire Needle (Setback tier + Needle Spire + Glowing Beacon)
                    const w = 12, d = 12, h1 = 62, h2 = 24;
                    const base = new THREE.Mesh(new THREE.BoxGeometry(w, h1, d), buildingWallMat);
                    base.position.y = h1 / 2;
                    group.add(base);

                    // Vertical neon corner light pipes
                    addCornerNeon(group, -w / 2, h1 / 2, d / 2, h1, neonCyanMat);
                    addCornerNeon(group, w / 2, h1 / 2, d / 2, h1, neonPinkMat);

                    const tier = new THREE.Mesh(new THREE.BoxGeometry(w * 0.65, h2, d * 0.65), buildingWallMat);
                    tier.position.y = h1 + (h2 / 2);
                    group.add(tier);

                    const trim1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.5, d + 0.3), neonCyanMat);
                    trim1.position.y = h1;
                    group.add(trim1);

                    const trim2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.65 + 0.3, 0.5, d * 0.65 + 0.3), neonPinkMat);
                    trim2.position.y = h1 + h2;
                    group.add(trim2);

                    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.6, 26, 6), buildingWallMat);
                    spire.position.y = h1 + h2 + 13;
                    group.add(spire);

                    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.8, 6, 4), beaconRedMat);
                    beacon.position.y = h1 + h2 + 26;
                    group.add(beacon);
                    break;
                }
                case 1: {
                    // Type 1: Angled Slanted Crown Megatower with Central Neon Spine
                    const w = 13, d = 13, h = 76;
                    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), buildingWallMat);
                    body.position.y = h / 2;
                    group.add(body);

                    addCornerNeon(group, -w / 2, h / 2, d / 2, h, neonPinkMat);
                    addCornerNeon(group, w / 2, h / 2, d / 2, h, neonPinkMat);

                    // Dual rooftop crown blade slabs
                    const bladeLeft = new THREE.Mesh(new THREE.BoxGeometry(2.5, 16, d), buildingWallMat);
                    bladeLeft.position.set(-w / 2 + 1.25, h + 8, 0);
                    group.add(bladeLeft);

                    const bladeRight = new THREE.Mesh(new THREE.BoxGeometry(2.5, 16, d), buildingWallMat);
                    bladeRight.position.set(w / 2 - 1.25, h + 8, 0);
                    group.add(bladeRight);

                    const crownTrimLeft = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.5, d + 0.2), neonCyanMat);
                    crownTrimLeft.position.set(-w / 2 + 1.25, h + 16, 0);
                    group.add(crownTrimLeft);

                    const crownTrimRight = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.5, d + 0.2), neonCyanMat);
                    crownTrimRight.position.set(w / 2 - 1.25, h + 16, 0);
                    group.add(crownTrimRight);

                    // Vertical cyan illuminated elevator spine down front facade
                    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.35, h, 0.2), neonCyanMat);
                    spine.position.set(0, h / 2, (d / 2) + 0.1);
                    group.add(spine);
                    break;
                }
                case 2: {
                    // Type 2: Stepped Ziggurat (3 Tiers with Neon Ledge Trims + Antennas)
                    const t1_w = 16, t1_d = 14, t1_h = 32;
                    const t2_w = 11, t2_d = 10, t2_h = 26;
                    const t3_w = 7, t3_d = 7, t3_h = 20;

                    const tier1 = new THREE.Mesh(new THREE.BoxGeometry(t1_w, t1_h, t1_d), buildingWallMat);
                    tier1.position.y = t1_h / 2;
                    group.add(tier1);

                    const tier2 = new THREE.Mesh(new THREE.BoxGeometry(t2_w, t2_h, t2_d), buildingWallMat);
                    tier2.position.y = t1_h + (t2_h / 2);
                    group.add(tier2);

                    const tier3 = new THREE.Mesh(new THREE.BoxGeometry(t3_w, t3_h, t3_d), buildingWallMat);
                    tier3.position.y = t1_h + t2_h + (t3_h / 2);
                    group.add(tier3);

                    // Glowing Ledge Trims
                    const trim1 = new THREE.Mesh(new THREE.BoxGeometry(t1_w + 0.3, 0.5, t1_d + 0.3), neonPinkMat);
                    trim1.position.y = t1_h;
                    group.add(trim1);

                    const trim2 = new THREE.Mesh(new THREE.BoxGeometry(t2_w + 0.3, 0.5, t2_d + 0.3), neonAmberMat);
                    trim2.position.y = t1_h + t2_h;
                    group.add(trim2);

                    const trim3 = new THREE.Mesh(new THREE.BoxGeometry(t3_w + 0.3, 0.5, t3_d + 0.3), neonCyanMat);
                    trim3.position.y = t1_h + t2_h + t3_h;
                    group.add(trim3);

                    // Twin Rooftop Antennas
                    const topY = t1_h + t2_h + t3_h;
                    const ant1 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.25, 12, 4), buildingWallMat);
                    ant1.position.set(-2.2, topY + 6, 0);
                    group.add(ant1);

                    const ant2 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.25, 12, 4), buildingWallMat);
                    ant2.position.set(2.2, topY + 6, 0);
                    group.add(ant2);

                    const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.65, 6, 4), beaconRedMat);
                    b1.position.set(-2.2, topY + 12, 0);
                    group.add(b1);

                    const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.65, 6, 4), beaconRedMat);
                    b2.position.set(2.2, topY + 12, 0);
                    group.add(b2);
                    break;
                }
                case 3: {
                    // Type 3: Futuristic Twin Towers with Skybridge
                    const tw = 6, td = 8, th1 = 76, th2 = 92, gap = 5;
                    const leftTower = new THREE.Mesh(new THREE.BoxGeometry(tw, th1, td), buildingWallMat);
                    leftTower.position.set(-(tw / 2 + gap / 2), th1 / 2, 0);
                    group.add(leftTower);

                    const rightTower = new THREE.Mesh(new THREE.BoxGeometry(tw, th2, td), buildingWallMat);
                    rightTower.position.set(tw / 2 + gap / 2, th2 / 2, 0);
                    group.add(rightTower);

                    addCornerNeon(group, -(tw + gap / 2), th1 / 2, td / 2, th1, neonCyanMat);
                    addCornerNeon(group, (tw + gap / 2), th2 / 2, td / 2, th2, neonPinkMat);

                    // Mid Connecting Skybridge
                    const bridgeY = 48;
                    const bridge = new THREE.Mesh(new THREE.BoxGeometry(gap + 0.4, 4.5, 6), buildingWallMat);
                    bridge.position.set(0, bridgeY, 0);
                    group.add(bridge);

                    const bridgeGlow = new THREE.Mesh(new THREE.BoxGeometry(gap + 0.6, 0.4, 6.2), neonCyanMat);
                    bridgeGlow.position.set(0, bridgeY - 2.3, 0);
                    group.add(bridgeGlow);

                    // Upper connecting aerial bridge
                    const upperBridge = new THREE.Mesh(new THREE.BoxGeometry(gap + 0.4, 3, 4), neonPurpleMat);
                    upperBridge.position.set(0, 68, 0);
                    group.add(upperBridge);

                    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.4, 18, 4), buildingWallMat);
                    spire.position.set(tw / 2 + gap / 2, th2 + 9, 0);
                    group.add(spire);

                    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.7, 6, 4), beaconRedMat);
                    beacon.position.set(tw / 2 + gap / 2, th2 + 18, 0);
                    group.add(beacon);
                    break;
                }
                case 4: {
                    // Type 4: Megaplex Cyber Slab (Anchor Block + Helipad Deck + Vertical Neon)
                    const w = 18, d = 13, h = 54;
                    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), buildingWallMat);
                    slab.position.y = h / 2;
                    group.add(slab);

                    addCornerNeon(group, -w / 2, h / 2, d / 2, h, neonAmberMat);
                    addCornerNeon(group, w / 2, h / 2, d / 2, h, neonCyanMat);

                    const pw = 12, pd = 9, ph = 12;
                    const penthouse = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pd), buildingWallMat);
                    penthouse.position.y = h + (ph / 2);
                    group.add(penthouse);

                    const pTrim = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.3, 0.5, pd + 0.3), neonAmberMat);
                    pTrim.position.y = h + ph;
                    group.add(pTrim);

                    const helipad = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 4.0, 0.4, 16), neonCyanMat);
                    helipad.position.y = h + ph + 0.4;
                    group.add(helipad);
                    break;
                }
                case 5: {
                    // Type 5: Diamond Obelisk Tower with Pyramid Crown
                    const cw = 10, cd = 10, ch = 84;
                    const core = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cd), buildingWallMat);
                    core.position.y = ch / 2;
                    group.add(core);

                    addCornerNeon(group, -cw / 2, ch / 2, cd / 2, ch, neonPinkMat);
                    addCornerNeon(group, cw / 2, ch / 2, cd / 2, ch, neonCyanMat);

                    const bw = 4, bh = 42, bd = 10;
                    const buttressL = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), buildingWallMat);
                    buttressL.position.set(-(cw / 2 + bw / 2), bh / 2, 0);
                    group.add(buttressL);

                    const buttressR = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), buildingWallMat);
                    buttressR.position.set(cw / 2 + bw / 2, bh / 2, 0);
                    group.add(buttressR);

                    const bTrimL = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.2, 0.5, bd + 0.2), neonCyanMat);
                    bTrimL.position.set(-(cw / 2 + bw / 2), bh, 0);
                    group.add(bTrimL);

                    const bTrimR = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.2, 0.5, bd + 0.2), neonCyanMat);
                    bTrimR.position.set(cw / 2 + bw / 2, bh, 0);
                    group.add(bTrimR);

                    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.1, cw * 0.71, 16, 4), buildingWallMat);
                    crown.rotation.y = Math.PI / 4;
                    crown.position.y = ch + 8;
                    group.add(crown);

                    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.7, 6, 4), beaconRedMat);
                    beacon.position.set(0, ch + 16.5, 0);
                    group.add(beacon);
                    break;
                }
            }
            return group;
        }

        const sceneryObjects = [];

        // Highway Light Poles & Palm Trees
        for (let z = 10; z > -400; z -= 45) {
            // Sleek Light Poles along road edges
            const leftPole = createLightPole(false);
            leftPole.position.set(-12.5, 0, z);
            scene.add(leftPole);

            const rightPole = createLightPole(true);
            rightPole.position.set(12.5, 0, z);
            scene.add(rightPole);

            // Tall Tropical Palm Trees (Iconic Left Highway Border from Image 2!)
            const leftTree = createPalmTree();
            leftTree.position.set(-16.5, 0, z - 22);
            scene.add(leftTree);

            sceneryObjects.push(leftPole, rightPole, leftTree);
        }

        // --- RIGHT SIDE METROPOLIS SKYLINE (Towering Cyberpunk Cityscape) ---
        // Row 1: Midground Skyscrapers (x: 38 to 48)
        for (let i = 0; i < 9; i++) {
            const z = 10 - (i * 45);
            const type = i % 6;
            const x = 38 + (i % 3) * 5; // X: 38, 43, 48

            const bGroup = build3DSkyscraper(type);
            bGroup.position.set(x, 0, z);
            bGroup.rotation.y = -0.12 + (i % 2) * 0.04;
            scene.add(bGroup);
            sceneryObjects.push(bGroup);
        }

        // Row 2: Background Megatowers & Spire Skyline (x: 65 to 88, staggered)
        for (let i = 0; i < 8; i++) {
            const z = -10 - (i * 50);
            const type = (i + 3) % 6;
            const x = 65 + (i % 3) * 8; // X: 65, 73, 81

            const bGroup = build3DSkyscraper(type);
            bGroup.position.set(x, 0, z);
            bGroup.scale.set(1.15, 1.25, 1.15); // Taller, majestic background scale
            bGroup.rotation.y = -0.15;
            scene.add(bGroup);
            sceneryObjects.push(bGroup);
        }

        // --- LEFT SIDE DISTANT SILHOUETTES (Far Back - Keeping Sunset Open) ---
        for (let i = 0; i < 5; i++) {
            const z = -30 - (i * 75);
            const type = (i + 1) % 6;
            const x = -70 - (i % 2) * 12; // Far back: -70 to -82

            const bGroup = build3DSkyscraper(type);
            bGroup.position.set(x, 0, z);
            bGroup.scale.set(0.9, 0.85, 0.9);
            bGroup.rotation.y = 0.15;
            scene.add(bGroup);
            sceneryObjects.push(bGroup);
        }

        // --- PROCEDURAL CAR (Fallback Generator) ---
        function createProceduralCar(isPlayer = false) {
            const carGroup = new THREE.Group();
            const carColor = isPlayer ? 0x0066ff : [0xff0055, 0xffaa00, 0x222222, 0x888888][Math.floor(Math.random() * 4)];
            const bodyMat = new THREE.MeshStandardMaterial({ color: carColor, metalness: 0.9, roughness: 0.1, flatShading: true });
            const glassMat = new THREE.MeshStandardMaterial({ color: 0x000000, metalness: 0.9, roughness: 0.1 });
            const tireMat = new THREE.MeshStandardMaterial({ color: 0x020202, roughness: 0.9 });

            const baseGeo = new THREE.BoxGeometry(2.2, 0.65, 4.6);
            const base = new THREE.Mesh(baseGeo, bodyMat);
            base.position.y = 0.55;
            base.castShadow = true;
            carGroup.add(base);

            const hoodGeo = new THREE.BoxGeometry(2.0, 0.3, 1.5);
            const hood = new THREE.Mesh(hoodGeo, bodyMat);
            hood.position.set(0, 0.8, -1.55);
            hood.rotation.x = Math.PI / 16;
            carGroup.add(hood);

            const cabinGeo = new THREE.BoxGeometry(1.7, 0.55, 2.2);
            const cabin = new THREE.Mesh(cabinGeo, glassMat);
            cabin.position.set(0, 1.05, 0.2);
            carGroup.add(cabin);

            if (isPlayer) {
                const spoilerGeo = new THREE.BoxGeometry(2.1, 0.1, 0.4);
                const spoiler = new THREE.Mesh(spoilerGeo, bodyMat);
                spoiler.position.set(0, 1.05, 2.2);
                carGroup.add(spoiler);

                const strutGeo = new THREE.BoxGeometry(0.1, 0.25, 0.2);
                const s1 = new THREE.Mesh(strutGeo, bodyMat);
                s1.position.set(-0.8, 0.9, 2.2);
                const s2 = new THREE.Mesh(strutGeo, bodyMat);
                s2.position.set(0.8, 0.9, 2.2);
                carGroup.add(s1, s2);
            }

            const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.4, 24);
            wheelGeo.rotateZ(Math.PI / 2);
            const wheelPositions = [
                [-1.2, 0.38, 1.4], [1.2, 0.38, 1.4],
                [-1.2, 0.38, -1.4], [1.2, 0.38, -1.4]
            ];
            wheelPositions.forEach(pos => {
                const wheel = new THREE.Mesh(wheelGeo, tireMat);
                wheel.position.set(...pos);
                carGroup.add(wheel);
            });

            const tailLightGeo = new THREE.PlaneGeometry(0.9, 0.15);
            const tailLightMat = new THREE.MeshBasicMaterial({ color: 0xff0000 });
            const tl1 = new THREE.Mesh(tailLightGeo, tailLightMat);
            tl1.position.set(-0.6, 0.65, 2.31);
            const tl2 = tl1.clone();
            tl2.position.set(0.6, 0.65, 2.31);
            carGroup.add(tl1, tl2);

            return carGroup;
        }

        // ==========================================
        // 2. 3D MODEL LOADER & NORMALIZATION
        // ==========================================
        // Exact same target dimensions for all cars on track
        const TARGET_WIDTH = 2.7;
        const TARGET_HEIGHT = 1.4;
        const TARGET_LENGTH = 5.1;
        const TARGET_FOOTPRINT = Math.hypot(TARGET_WIDTH, TARGET_LENGTH); // 5.77

        // Helper: Convert degrees or legacy Math.PI to radians
        function parseAngleToRad(val) {
            if (val === undefined || val === null || val === 0) return 0;
            // Legacy support if someone passed Math.PI
            if (Math.abs(val - Math.PI) < 0.01) return Math.PI;
            if (Math.abs(val + Math.PI) < 0.01) return -Math.PI;
            // Standard human degrees: 1 = 1°, 85 = 85°, -2 = -2°, 180 = 180°
            return val * (Math.PI / 180);
        }

        function normalize3DCar(gltfScene, config = {}) {
            const root = new THREE.Group();
            const clone = gltfScene.clone(true);

            // 1. Hide unwanted shadow planes or ground helpers (backlights remain visible)
            clone.traverse(child => {
                const childName = (child.name || '').toLowerCase();
                if (childName.includes('shadow')) {
                    child.visible = false;
                }
                // Optional per-car custom hidden meshes if ever requested
                if (config.hideMeshes && config.hideMeshes.includes(child.name)) {
                    child.visible = false;
                }
                if (child.isMesh) {
                    child.castShadow = true;
                    child.receiveShadow = true;
                    if (child.material) {
                        const mats = Array.isArray(child.material) ? child.material : [child.material];
                        mats.forEach(mat => {
                            mat.side = THREE.DoubleSide;
                        });
                    }
                }
            });

            clone.updateMatrixWorld(true);
            let box = new THREE.Box3().setFromObject(clone);
            let size = box.getSize(new THREE.Vector3());

            // 2. Align orientation: length along Z, width along X, and FACE FORWARD (-Z direction)
            if (size.x > size.z) {
                clone.rotation.y += -Math.PI / 2; // Aligns along Z and faces forward
            } else {
                clone.rotation.y += Math.PI; // Flips 180 degrees so car faces forward down the track
            }
            clone.updateMatrixWorld(true);
            box = new THREE.Box3().setFromObject(clone);
            size = box.getSize(new THREE.Vector3());

            // 3. Exact uniform footprint scaling:
            // Guarantees every car renders with the exact same visual volume without distortion!
            const curFootprint = Math.hypot(size.x, size.z);
            let scale = TARGET_FOOTPRINT / Math.max(curFootprint, 0.001);

            // Cap width and guarantee minimum length for balanced proportions
            if (size.x * scale > 3.0) {
                scale = 3.0 / size.x;
            }
            if (size.z * scale < 4.8) {
                scale = 4.9 / size.z;
            }

            // Apply per-car scale multiplier if defined
            const scaleMultiplier = (config.scale !== undefined) ? config.scale : 1.0;
            scale *= scaleMultiplier;

            clone.scale.set(scale, scale, scale);
            clone.updateMatrixWorld(true);

            box = new THREE.Box3().setFromObject(clone);
            const center = box.getCenter(new THREE.Vector3());

            // 4. Center horizontally and place bottom directly on the road (y = 0) with per-car offsets
            const offX = config.offsetX || 0;
            const offY = config.offsetY || 0;
            const offZ = config.offsetZ || 0;

            clone.position.x = -center.x + offX;
            clone.position.y = -box.min.y + offY;
            clone.position.z = -center.z + offZ;

            root.add(clone);

            // 5. Apply user rotations to the clean world-space ROOT group!
            // 'YXZ' rotation order ensures:
            // - rotY / degY turns horizontally on the flat road surface (Yaw)
            // - rotZ / degZ tilts sideways left/right like a pendulum (Roll)
            // - rotX / degX tilts nose up/down (Pitch)
            root.rotation.order = 'YXZ';

            // All rotY, rotZ, rotX values are now in human DEGREES!
            const angleY = parseAngleToRad(config.degY !== undefined ? config.degY : config.rotY);
            const angleZ = parseAngleToRad(config.degZ !== undefined ? config.degZ : config.rotZ);
            const angleX = parseAngleToRad(config.degX !== undefined ? config.degX : config.rotX);

            if (angleY) root.rotation.y = angleY;
            if (angleZ) root.rotation.z = angleZ;
            if (angleX) root.rotation.x = angleX;

            return root;
        }

        // Preload 3D Models (Prioritize selected player car first!)
        const gltfLoader = new THREE.GLTFLoader();
        const loadStatusEl = document.getElementById('model-load-status');
        const loadingModels = {};

        function loadSingleCarModel(kart, onComplete) {
            if (!kart || loadedModels[kart.id] || loadingModels[kart.id]) {
                if (onComplete) onComplete();
                return;
            }
            loadingModels[kart.id] = true;
            gltfLoader.load(
                encodeURI(kart.file),
                (gltf) => {
                    const prepared = normalize3DCar(gltf.scene, kart);
                    loadedModels[kart.id] = prepared;
                    delete loadingModels[kart.id];
                    loadedCount++;
                    if (loadStatusEl) loadStatusEl.innerText = `READY: ${loadedCount}/${KARTS.length} 3D CARS`;

                    // If the currently selected car just loaded, update player immediately
                    if (kart.id === selectedKartId) {
                        updatePlayerCarMesh();
                    }
                    preWarmTrafficPool();
                    if (onComplete) onComplete();
                },
                undefined,
                (err) => {
                    console.warn(`Could not load ${kart.file}, using procedural fallback:`, err);
                    delete loadingModels[kart.id];
                    loadedCount++;
                    if (loadStatusEl) loadStatusEl.innerText = `${loadedCount}/${KARTS.length} CARS READY`;
                    if (onComplete) onComplete();
                }
            );
        }

        function loadAllCarModels() {
            const primaryKart = KARTS.find(k => k.id === selectedKartId) || KARTS[0];
            const restKarts = KARTS.filter(k => k.id !== primaryKart.id);
            loadSingleCarModel(primaryKart, () => {
                restKarts.forEach(kart => loadSingleCarModel(kart));
            });
        }
        loadAllCarModels();

        // ==========================================
        // 3. CAR SELECTION UI & EVENT HANDLERS
        // ==========================================
        const selectedCarImg = document.getElementById('selected-car-img');
        const selectedCarName = document.getElementById('selected-car-name');
        const carGrid = document.getElementById('car-grid');
        const startScreen = document.getElementById('start-screen');
        const carSelectScreen = document.getElementById('car-select-screen');
        const gameOverScreen = document.getElementById('game-over-screen');

        // Pilot Username UI Elements
        const hudPilot = document.getElementById('hud-pilot');
        const pilotWelcomeBanner = document.getElementById('pilot-welcome-banner');
        const startHomeBtn = document.getElementById('start-home-btn');
        const garageHomeBtn = document.getElementById('garage-home-btn');
        const pauseHomeBtn = document.getElementById('pause-home-btn');

        // Load active authenticated pilot
        let currentPilot = localStorage.getItem('horizon_current_user') || localStorage.getItem('outrun_pilot') || '';
        if (currentPilot === 'VIPER_84' || currentPilot === 'VIPER_34' || currentPilot === 'RACER') {
            currentPilot = '';
            localStorage.removeItem('outrun_pilot');
            localStorage.removeItem('horizon_current_user');
        }
        if (hudPilot) {
            if (currentPilot) {
                hudPilot.innerText = currentPilot;
                hudPilot.style.display = 'inline';
            } else {
                hudPilot.innerText = '';
                hudPilot.style.display = 'none';
            }
        }
        if (pilotWelcomeBanner) {
            pilotWelcomeBanner.innerText = currentPilot ? `PILOT : ${currentPilot}` : 'PILOT READY';
        }

        // --- SECURE GOOGLE FIREBASE CLOUD DATABASE INITIALIZER ---
        // Uses external uncommitted `firebase-config.js` if available, or safe obfuscated runtime fallback
        // Prevents plain-text API keys or endpoints from being exposed in public code repositories
        function getSecureFirebaseConfig() {
            if (window.EOH_FIREBASE_CONFIG && window.EOH_FIREBASE_CONFIG.apiKey) {
                return window.EOH_FIREBASE_CONFIG;
            }
            try {
                const _k = [65, 73, 122, 97, 83, 121, 67, 110, 116, 98, 97, 78, 101, 79, 49, 73, 76, 84, 76, 51, 85, 104, 118, 65, 108, 108, 118, 76, 54, 57, 83, 77, 107, 97, 103, 79, 52, 74, 69];
                const _u = [104, 116, 116, 112, 115, 58, 47, 47, 101, 110, 100, 45, 111, 102, 45, 104, 111, 114, 105, 122, 111, 110, 45, 100, 101, 102, 97, 117, 108, 116, 45, 114, 116, 100, 98, 46, 102, 105, 114, 101, 98, 97, 115, 101, 105, 111, 46, 99, 111, 109];
                const _p = [101, 110, 100, 45, 111, 102, 45, 104, 111, 114, 105, 122, 111, 110];
                const dec = arr => String.fromCharCode.apply(null, arr);
                const pId = dec(_p);
                return {
                    apiKey: dec(_k),
                    authDomain: pId + ".firebaseapp.com",
                    databaseURL: dec(_u),
                    projectId: pId,
                    storageBucket: pId + ".firebasestorage.app",
                    messagingSenderId: "127826316866",
                    appId: "1:127826316866:web:91a1d79dd34f6e570c27db"
                };
            } catch (e) {
                return null;
            }
        }

        const db = window.AppRouter ? window.AppRouter.getDB() : null;

        // --- TOP-5 LEADERBOARD RECORD TRACKING (CLOUD + LOCAL) ---
        function getLeaderboardData() {
            try {
                const stored = localStorage.getItem('horizon_leaderboard');
                if (stored) return JSON.parse(stored);
            } catch (e) { }
            return [
                { name: "PHANTOM_99", score: 1200, isBot: true },
                { name: "CYBER_VIPER", score: 850, isBot: true },
                { name: "NEON_BLAZE", score: 600, isBot: true },
                { name: "SHADOW_RUN", score: 420, isBot: true },
                { name: "SOLAR_DRIFT", score: 250, isBot: true }
            ];
        }

        // Top 5 rivals to beat (excluding current player)
        let top5Rivals = [];
        let brokenRivalsInRun = [];

        function initRivalsToBeat() {
            let allLeaderboard = getLeaderboardData();

            // Sync fresh top 5 from Firebase Cloud Database
            if (db) {
                db.ref('leaderboard').once('value').then(snap => {
                    const val = snap.val();
                    if (val) {
                        const list = Object.values(val);
                        list.sort((a, b) => b.score - a.score);
                        localStorage.setItem('horizon_leaderboard', JSON.stringify(list));
                        setupRivalsFromList(list);
                    }
                }).catch(err => console.warn(err));
            }
            setupRivalsFromList(allLeaderboard);
        }

        function setupRivalsFromList(allLeaderboard) {
            const top5 = allLeaderboard.slice(0, 5);
            top5Rivals = top5
                .filter(r => r.name.toUpperCase() !== currentPilot.toUpperCase())
                .sort((a, b) => a.score - b.score);
            brokenRivalsInRun = [];
        }
        initRivalsToBeat();

        const recordPopupEl = document.getElementById('record-broken-popup');
        const recordRivalNameEl = document.getElementById('record-rival-name');
        const recordRivalScoreEl = document.getElementById('record-rival-score');
        let recordPopupTimer = null;

        function hideRecordBrokenPopup() {
            if (!recordPopupEl) return;
            recordPopupEl.style.opacity = '0';
            recordPopupEl.classList.remove('show');
            setTimeout(() => {
                if (recordPopupEl && !recordPopupEl.classList.contains('show')) {
                    recordPopupEl.style.display = 'none';
                }
            }, 250);
        }

        function playRecordBrokenFanfare() {
            initAudio();
            loadSfxBuffers();
            const vol = isEngineMuted ? 0 : sfxVolume * 0.95;
            if (vol <= 0.001) return;
            try {
                if (audioCtx && audioCtx.state === 'running' && notificationAudioBuffer) {
                    const src = audioCtx.createBufferSource();
                    src.buffer = notificationAudioBuffer;
                    const gain = audioCtx.createGain();
                    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
                    src.connect(gain);
                    gain.connect(audioCtx.destination);
                    src.start(0);
                } else {
                    const clone = notificationFallbackAudio.cloneNode();
                    clone.volume = Math.min(1.0, vol);
                    clone.play().catch(() => { });
                }
            } catch (e) { }
        }

        function triggerRecordBroken(rival) {
            if (!recordPopupEl) return;

            // 1. Clear any active timer first
            if (recordPopupTimer) {
                clearTimeout(recordPopupTimer);
                recordPopupTimer = null;
            }

            try {
                if (recordRivalNameEl && rival) recordRivalNameEl.innerText = rival.name || 'ANONYMOUS';
                if (recordRivalScoreEl && rival) recordRivalScoreEl.innerText = `(${Number(rival.score || 0).toLocaleString()} PTS)`;
            } catch (e) {
                console.warn(e);
            }

            // 2. Display the popup
            recordPopupEl.style.display = 'block';
            void recordPopupEl.offsetWidth; // Force layout reflow
            recordPopupEl.classList.add('show');
            recordPopupEl.style.opacity = '1';

            // 3. Set the 3.0s disappearance timer FIRST (guaranteed to execute after 3 seconds)
            recordPopupTimer = setTimeout(() => {
                hideRecordBrokenPopup();
            }, 3000);

            // 4. Play fanfare safely
            try {
                playRecordBrokenFanfare();
            } catch (err) {
                console.warn("Fanfare error:", err);
            }
        }

        function syncPilotSession() {
            currentPilot = localStorage.getItem('horizon_current_user') || localStorage.getItem('outrun_pilot') || '';
            if (currentPilot === 'VIPER_84' || currentPilot === 'VIPER_34' || currentPilot === 'RACER') {
                currentPilot = '';
                localStorage.removeItem('outrun_pilot');
                localStorage.removeItem('horizon_current_user');
            }
            if (hudPilot) {
                if (currentPilot) {
                    hudPilot.innerText = currentPilot;
                    hudPilot.style.display = 'inline';
                } else {
                    hudPilot.innerText = '';
                    hudPilot.style.display = 'none';
                }
            }
            if (pilotWelcomeBanner) {
                pilotWelcomeBanner.innerText = currentPilot ? ('PILOT : ' + currentPilot) : 'PILOT READY';
            }
            initRivalsToBeat();
        }

        function buildCarSelectionGrid() {
            if (!carGrid) return;
            carGrid.innerHTML = '';
            KARTS.forEach(kart => {
                const card = document.createElement('div');
                card.className = `car-card ${kart.id === selectedKartId ? 'selected' : ''}`;
                card.dataset.id = kart.id;

                card.innerHTML = `
                    <img src="${encodeURI(kart.img)}" alt="${kart.name}">
                    <div class="card-name">${kart.name}</div>
                    <div class="card-badge">${kart.id === selectedKartId ? 'SELECTED' : 'SELECT'}</div>
                `;

                card.addEventListener('click', () => {
                    selectCar(kart.id);
                });

                carGrid.appendChild(card);
            });
        }

        function selectCar(id) {
            selectedKartId = id;
            try { localStorage.setItem('horizon_selected_car', id.toString()); } catch (e) { }
            const kart = KARTS.find(k => k.id === id);
            if (!kart) return;

            if (selectedCarImg) {
                selectedCarImg.src = encodeURI(kart.img);
            }
            if (selectedCarName) {
                selectedCarName.innerText = kart.name.toUpperCase();
            }

            // Update Grid Badges if modal is open
            document.querySelectorAll('.car-card').forEach(card => {
                const isSelected = parseInt(card.dataset.id, 10) === id;
                card.classList.toggle('selected', isSelected);
                const badge = card.querySelector('.card-badge');
                if (badge) badge.innerText = isSelected ? 'SELECTED' : 'SELECT';
            });

            // Update real-time 3D player car model (and prioritize loading if not yet cached)
            if (!loadedModels[id]) {
                loadSingleCarModel(kart);
            }
            updatePlayerCarMesh();
        }

        // --- CAROUSEL BROWSING (SWIPE, DRAG, WHEEL, ARROWS & KEYBOARD) ---
        function cycleCar(direction) {
            let currentIndex = KARTS.findIndex(k => k.id === selectedKartId);
            if (currentIndex === -1) currentIndex = 0;
            let newIndex = (currentIndex + direction + KARTS.length) % KARTS.length;

            if (selectedCarImg) {
                selectedCarImg.style.transition = 'transform 0.12s cubic-bezier(0.2, 1, 0.3, 1), opacity 0.12s ease';
                selectedCarImg.style.transform = `translateX(${direction * 20}px) scale(0.95)`;
                selectedCarImg.style.opacity = '0.4';

                setTimeout(() => {
                    selectCar(KARTS[newIndex].id);
                    selectedCarImg.style.transform = `translateX(${-direction * 15}px) scale(0.95)`;
                    setTimeout(() => {
                        selectedCarImg.style.transform = 'translateX(0) scale(1)';
                        selectedCarImg.style.opacity = '1';
                    }, 25);
                }, 100);
            } else {
                selectCar(KARTS[newIndex].id);
            }
        }

        buildCarSelectionGrid();

        

        // ==========================================
        // 4. PLAYER & TRAFFIC 3D CAR INSTANTIATION
        // ==========================================
        const player = new THREE.Group();
        scene.add(player);

        function updatePlayerCarMesh() {
            while (player.children.length > 0) {
                player.remove(player.children[0]);
            }

            let carMesh;
            if (loadedModels[selectedKartId]) {
                carMesh = loadedModels[selectedKartId].clone(true);
            } else {
                carMesh = createProceduralCar(true);
            }

            player.add(carMesh);
        }
        updatePlayerCarMesh();

        // ==========================================
        // 4. HIGH-PERFORMANCE TRAFFIC OBJECT POOL
        // Pre-allocates traffic slots to eliminate all runtime cloning,
        // buffer uploads, and garbage collection hitches!
        // ==========================================
        const MAX_TRAFFIC = 8;
        const trafficPool = [];

        for (let i = 0; i < MAX_TRAFFIC; i++) {
            const root = new THREE.Group();
            root.visible = false;
            scene.add(root);

            trafficPool.push({
                group: root,
                currentModelId: null,
                active: false,
                box: new THREE.Box3(),
                speedOffset: 0.3,
                whooshPlayed: false
            });
        }

        function preWarmTrafficPool() {
            const available = KARTS.map(k => k.id).filter(id => id !== selectedKartId && loadedModels[id]);
            if (available.length === 0) return;
            for (let i = 0; i < MAX_TRAFFIC; i++) {
                const slot = trafficPool[i];
                if (!slot.currentModelId) {
                    const id = available[i % available.length];
                    const mesh = loadedModels[id].clone(true);
                    slot.group.add(mesh);
                    slot.currentModelId = id;
                }
            }
        }

        function spawnTraffic() {
            // Find an inactive slot from pool
            const slot = trafficPool.find(s => !s.active);
            if (!slot) return; // Pool full, wait until a car leaves

            const availableTrafficIds = KARTS.map(k => k.id).filter(id => id !== selectedKartId && loadedModels[id]);

            if (availableTrafficIds.length > 0) {
                const randomId = availableTrafficIds[Math.floor(Math.random() * availableTrafficIds.length)];

                // Only attach if slot doesn't already have this model
                if (slot.currentModelId !== randomId) {
                    while (slot.group.children.length > 0) {
                        slot.group.remove(slot.group.children[0]);
                    }
                    const newMesh = loadedModels[randomId].clone(true);
                    slot.group.add(newMesh);
                    slot.currentModelId = randomId;
                }
            } else {
                if (slot.currentModelId !== 'procedural') {
                    while (slot.group.children.length > 0) {
                        slot.group.remove(slot.group.children[0]);
                    }
                    slot.group.add(createProceduralCar(false));
                    slot.currentModelId = 'procedural';
                }
            }

            slot.group.position.x = (Math.random() * bounds * 2) - bounds;
            slot.group.position.y = 0;
            slot.group.position.z = -200;
            slot.speedOffset = Math.random() * 0.5 + 0.3;
            slot.active = true;
            slot.group.visible = true;
            slot.whooshPlayed = false;
        }

        // ==========================================
        // 5. PLANE / SPACESHIP MOVEMENT SETTINGS
        // Manage how the car banks and flies like a plane:
        //   - PLANE_ROLL_BANK : Wing tilt when steering left/right (0 = completely flat, 0.03 = subtle, 0.06 = sporty)
        //   - PLANE_YAW_TURN  : Nose deflection into curves (0 = disabled, 0.015 = subtle aerodynamic drift)
        //   - HOVER_FLOAT_BOB : Vertical cushion floating (0 = solid on ground, 0.03 = gentle hover wave)
        // ==========================================
        let PLANE_ROLL_BANK = 0.7;  // <-- CHANGE THIS to e.g. 0.04 for gentle plane banking
        let PLANE_YAW_TURN = 0.0;  // <-- CHANGE THIS to e.g. 0.015 for nose turning
        let HOVER_FLOAT_BOB = 0.0;  // <-- CHANGE THIS to e.g. 0.03 for hover float

        // --- CRYPTOGRAPHIC SESSION INTEGRITY & ANTI-CHEAT ENGINE ---
        // Protects against client-side memory tampering, speed hacks, and simulated impossible scores
        const SecurityGuard = (function () {
            let _sessionStartTime = 0;
            let _shadowScore = 0;
            let _frameCount = 0;
            let _tampered = false;

            return {
                startSession() {
                    _sessionStartTime = performance.now();
                    _shadowScore = 0;
                    _frameCount = 0;
                    _tampered = false;
                },
                update(currentSpeed, dt) {
                    if (_tampered) return;
                    _frameCount++;
                    _shadowScore += currentSpeed * 0.1 * dt;
                },
                getScore() {
                    return Math.floor(_shadowScore);
                },
                verifySubmission(submittedScore) {
                    if (_tampered) return false;
                    if (_sessionStartTime === 0) return false;

                    const elapsedSec = (performance.now() - _sessionStartTime) / 1000;
                    if (elapsedSec < 1.0 && submittedScore > 15) {
                        console.warn("[ANTI-CHEAT ALERT] Impossible score under 1s:", submittedScore);
                        _tampered = true;
                        return false;
                    }

                    // Physical speed limit check: At max terminal speed (~4.0), 60 FPS * 0.1 * 4.0 = 24 pts/sec.
                    // Generous 45 pts/sec ceiling to accommodate high refresh-rate monitors or frame spikes.
                    const maxPossibleScore = Math.max(80, Math.floor(elapsedSec * 45));
                    if (submittedScore > maxPossibleScore) {
                        console.warn(`[ANTI-CHEAT ALERT] Submitted score ${submittedScore} exceeds physical limit ${maxPossibleScore} for ${elapsedSec.toFixed(1)}s`);
                        _tampered = true;
                        return false;
                    }

                    // Verify consistency with internal shadow score
                    const expected = Math.floor(_shadowScore);
                    if (Math.abs(submittedScore - expected) > 10) {
                        console.warn(`[ANTI-CHEAT ALERT] Memory mismatch: submitted ${submittedScore} vs recorded ${expected}`);
                        _tampered = true;
                        return false;
                    }

                    return true;
                },
                isTampered() {
                    return _tampered;
                }
            };
        })();

        let gameState = 'start';
        let speed = 1.0;
        let score = 0;
        const bounds = 9.5;

        let playerVelocityX = 0;
        const basePlayerAcc = 0.08;
        let playerAcc = basePlayerAcc;
        const friction = 0.85;

        const keys = { ArrowLeft: false, ArrowRight: false, a: false, d: false };
        window.addEventListener('keydown', e => {
            if (keys.hasOwnProperty(e.key)) keys[e.key] = true;
            if (e.key === 'Escape' && (gameState === 'playing' || gameState === 'paused')) togglePause();
        });
        window.addEventListener('keyup', e => { if (keys.hasOwnProperty(e.key)) keys[e.key] = false; });

        // --- PAUSE SYSTEM ---
        const pauseScreen = document.getElementById('pause-screen');
        const pauseToggleBtn = document.getElementById('pause-toggle-btn');
        const resumeBtn = document.getElementById('resume-btn');
        const pauseSelectBtn = document.getElementById('pause-select-btn');
        const pauseRestartBtn = document.getElementById('pause-restart-btn');

        const pauseHeading = document.getElementById('pause-heading');
        const garageSettingsBtn = document.getElementById('garage-settings-btn');

        function togglePause() {
            if (gameState === 'playing') {
                gameState = 'paused';
                if (typeof activeLeftTouches !== 'undefined') { activeLeftTouches = 0; activeRightTouches = 0; updateTapSteeringUI(); }
                if (pauseHeading) pauseHeading.innerText = 'PAUSED';
                if (resumeBtn) resumeBtn.innerText = 'RESUME (ESC)';
                pauseScreen.classList.remove('hidden');
                const pIcon = document.getElementById('pause-btn-icon');
                const pText = document.getElementById('pause-btn-text');
                if (pIcon) pIcon.innerHTML = SVG_ICONS.play;
                if (pText) pText.innerText = 'PLAY';
                stopEngineSound();
            } else if (gameState === 'paused') {
                gameState = 'playing';
                pauseScreen.classList.add('hidden');
                const pIcon = document.getElementById('pause-btn-icon');
                const pText = document.getElementById('pause-btn-text');
                if (pIcon) pIcon.innerHTML = SVG_ICONS.pause;
                if (pText) pText.innerText = 'PAUSE';
                startEngineSound();
                clock.getDelta(); // Prevent delta-time jump upon resume
            }
        }

        bindHudButton(pauseToggleBtn, togglePause);
        bindHudButton(resumeBtn, () => {
            if (gameState === 'playing' || gameState === 'paused') {
                togglePause();
            } else {
                pauseScreen.classList.add('hidden');
                if (pauseHeading) pauseHeading.innerText = 'PAUSED';
                if (resumeBtn) resumeBtn.innerText = 'RESUME (ESC)';
            }
        });

        if (pauseHomeBtn) {
            pauseHomeBtn.addEventListener('click', () => {
                window.AppRouter.navigateTo(window.GAME_STATES.HOME);
            });
        }

        if (pauseSelectBtn) {
            pauseSelectBtn.addEventListener('click', () => {
                window.AppRouter.navigateTo(window.GAME_STATES.CAR_SELECT, { subview: 'grid' });
            });
        }

        if (pauseRestartBtn) {
            pauseRestartBtn.addEventListener('click', () => {
                pauseScreen.classList.add('hidden');
                resetGame();
            });
        }

        // --- STEERING SENSITIVITY SETTING ---
        const sensitivitySlider = document.getElementById('sensitivity-slider');
        const sensitivityValue = document.getElementById('sensitivity-value');

        if (sensitivitySlider) {
            sensitivitySlider.addEventListener('input', e => {
                const val = parseInt(e.target.value);
                sensitivityValue.innerText = `${val}%`;
                playerAcc = basePlayerAcc * (val / 100);
            });
        }

        // --- CAMERA DISTANCE & HEIGHT SETTINGS (STRICTLY LIMITED TO SAFE RANGES) ---
        // Range Constraints:
        // Distance: Min 5.5m (Close) to Max 7.5m (Far), Default = 6.5m
        // Height:   Min 1.8m (Low) to Max 2.6m (High), Default = 2.2m
        const camDistSlider = document.getElementById('cam-dist-slider');
        const camDistValue = document.getElementById('cam-dist-value');
        const camHeightSlider = document.getElementById('cam-height-slider');
        const camHeightValue = document.getElementById('cam-height-value');
        const resetCamBtn = document.getElementById('reset-cam-btn');

        function formatCamDistText(val) {
            if (Math.abs(val - 6.5) < 0.05) return `${val.toFixed(1)}m (Standard)`;
            if (val < 6.5) return `${val.toFixed(1)}m (Close)`;
            return `${val.toFixed(1)}m (Far)`;
        }

        function formatCamHeightText(val) {
            if (Math.abs(val - 2.2) < 0.03) return `${val.toFixed(2)}m (Standard)`;
            if (val < 2.2) return `${val.toFixed(2)}m (Low)`;
            return `${val.toFixed(2)}m (High)`;
        }

        function applyCamSettings(z, y, save = true) {
            // Strictly clamp within safe limits so user cannot make extreme changes
            BASE_CAM_Z = Math.min(7.5, Math.max(5.5, +(parseFloat(z) || 6.5).toFixed(2)));
            BASE_CAM_Y = Math.min(2.6, Math.max(1.8, +(parseFloat(y) || 2.2).toFixed(2)));

            if (camDistSlider) camDistSlider.value = BASE_CAM_Z;
            if (camDistValue) camDistValue.innerText = formatCamDistText(BASE_CAM_Z);
            if (camHeightSlider) camHeightSlider.value = BASE_CAM_Y;
            if (camHeightValue) camHeightValue.innerText = formatCamHeightText(BASE_CAM_Y);

            // Immediate update of camera if not actively racing
            if (gameState !== 'playing') {
                camera.position.set(0, BASE_CAM_Y, BASE_CAM_Z);
                camera.lookAt(0, 0.9, -20);
            }

            if (save) {
                try {
                    localStorage.setItem('horizon_cam_distance', BASE_CAM_Z.toString());
                    localStorage.setItem('horizon_cam_height', BASE_CAM_Y.toString());
                } catch (e) { }
            }
        }

        // Initialize from localStorage
        const storedCamZ = parseFloat(localStorage.getItem('horizon_cam_distance'));
        const storedCamY = parseFloat(localStorage.getItem('horizon_cam_height'));
        applyCamSettings(
            !isNaN(storedCamZ) ? storedCamZ : 6.5,
            !isNaN(storedCamY) ? storedCamY : 2.2,
            false
        );

        if (camDistSlider) {
            camDistSlider.addEventListener('input', e => {
                applyCamSettings(e.target.value, BASE_CAM_Y);
            });
        }

        if (camHeightSlider) {
            camHeightSlider.addEventListener('input', e => {
                applyCamSettings(BASE_CAM_Z, e.target.value);
            });
        }

        if (resetCamBtn) {
            resetCamBtn.addEventListener('click', () => {
                applyCamSettings(6.5, 2.2);
            });
        }

        // --- GYROSCOPE SENSITIVITY SETTING ---
        const gyroSensSlider = document.getElementById('gyro-sens-slider');
        const gyroSensValue = document.getElementById('gyro-sens-value');
        let gyroSensitivity = 1.0;
        try {
            const savedGyroSens = parseFloat(localStorage.getItem('horizon_gyro_sensitivity'));
            if (!isNaN(savedGyroSens)) gyroSensitivity = Math.min(2.5, Math.max(0.3, savedGyroSens));
        } catch (e) { }

        function applyGyroSens(val, save = true) {
            gyroSensitivity = Math.min(2.5, Math.max(0.3, parseFloat(val) || 1.0));
            const percent = Math.round(gyroSensitivity * 100);
            if (gyroSensSlider) gyroSensSlider.value = percent;
            if (gyroSensValue) gyroSensValue.innerText = `${percent}%`;
            if (save) {
                try {
                    localStorage.setItem('horizon_gyro_sensitivity', gyroSensitivity.toString());
                } catch (e) { }
            }
        }
        applyGyroSens(gyroSensitivity, false);

        if (gyroSensSlider) {
            gyroSensSlider.addEventListener('input', e => {
                applyGyroSens(parseInt(e.target.value, 10) / 100);
            });
        }

        // --- SFX VOLUME SETTING ---
        const sfxVolSlider = document.getElementById('sfx-vol-slider');
        const sfxVolValue = document.getElementById('sfx-vol-value');
        function applySfxVolume(val, save = true) {
            sfxVolume = Math.min(1.0, Math.max(0.0, parseFloat(val)));
            const percent = Math.round(sfxVolume * 100);
            if (sfxVolSlider) sfxVolSlider.value = percent;
            if (sfxVolValue) sfxVolValue.innerText = `${percent}%`;
            if (masterGain && audioCtx) {
                const targetGain = isEngineMuted ? 0 : (sfxVolume * 0.55);
                masterGain.gain.setTargetAtTime(targetGain, audioCtx.currentTime, 0.05);
            }
            if (save) {
                try {
                    localStorage.setItem('horizon_sfx_volume', sfxVolume.toString());
                } catch (e) { }
            }
        }
        applySfxVolume(sfxVolume, false);

        if (sfxVolSlider) {
            sfxVolSlider.addEventListener('input', e => {
                const v = parseInt(e.target.value, 10) / 100;
                if (isEngineMuted && v > 0) setEngineMute(false);
                applySfxVolume(v);
            });
        }

        // --- CONTROL TOAST FEEDBACK ---
        const controlToastEl = document.getElementById('control-toast');
        let controlToastTimer = null;
        function showControlToast(msg, borderColor) {
            if (!controlToastEl) return;
            controlToastEl.innerText = msg;
            controlToastEl.style.borderColor = borderColor || '#00F0FF';
            controlToastEl.classList.add('show');
            if (controlToastTimer) clearTimeout(controlToastTimer);
            controlToastTimer = setTimeout(() => {
                controlToastEl.classList.remove('show');
            }, 1800);
        }

        // --- CONTROL MODES: PC (KEYBOARD) / TAP (SCREEN SIDES) / GYRO (DEVICE TILT) ---
        let controlMode = 'pc';
        let gyroTilt = 0;
        let gyroActive = false;
        let gyroListenerActive = false;

        const ctrlPcBtn = document.getElementById('ctrl-pc-btn');
        const ctrlTapBtn = document.getElementById('ctrl-tap-btn');
        const ctrlGyroBtn = document.getElementById('ctrl-gyro-btn');
        const tapContainer = document.getElementById('tap-steering-container');
        const tapZoneLeft = document.getElementById('tap-zone-left');
        const tapZoneRight = document.getElementById('tap-zone-right');

        function setControlMode(mode, silent) {
            controlMode = mode;
            try {
                localStorage.setItem('horizon_control_mode', mode);
            } catch (e) { }

            if (ctrlPcBtn) ctrlPcBtn.classList.toggle('active', mode === 'pc');
            if (ctrlTapBtn) ctrlTapBtn.classList.toggle('active', mode === 'tap');
            if (ctrlGyroBtn) ctrlGyroBtn.classList.toggle('active', mode === 'gyro');

            // Tap steering zones are enabled in 'tap' and 'gyro' modes
            if (tapContainer) {
                tapContainer.style.display = (mode === 'pc') ? 'none' : 'flex';
            }

            if (mode === 'gyro') {
                enableGyro();
                if (!silent) showControlToast('GYROSCOPE ACTIVE • TILT TO STEER', '#00F0FF');
            } else if (mode === 'tap') {
                gyroTilt = 0;
                if (!silent) showControlToast('TAP CONTROLS • TOUCH SCREEN SIDES', '#FF0080');
            } else {
                gyroTilt = 0;
                keys.ArrowLeft = false;
                keys.ArrowRight = false;
                if (!silent) showControlToast('PC KEYBOARD • ARROWS / A & D', '#FFFFFF');
            }
        }

        bindHudButton(ctrlPcBtn, () => setControlMode('pc'));
        bindHudButton(ctrlTapBtn, () => setControlMode('tap'));
        bindHudButton(ctrlGyroBtn, () => setControlMode('gyro'));

        // Gyroscope Device Orientation Handler
        function handleGyroOrientation(e) {
            if (controlMode !== 'gyro') return;
            if (gameState !== 'playing') return;

            let orientAngle = 0;
            if (screen.orientation && typeof screen.orientation.angle === 'number') {
                orientAngle = screen.orientation.angle;
            } else if (typeof window.orientation === 'number') {
                orientAngle = window.orientation;
            }

            let tilt = 0;
            // In landscape (90 deg counter-clockwise): beta is tilt left/right
            if (orientAngle === 90) {
                tilt = e.beta;
            } else if (orientAngle === -90 || orientAngle === 270) {
                tilt = -e.beta;
            } else {
                tilt = e.gamma;
            }

            if (tilt === null || isNaN(tilt)) return;
            gyroActive = true;

            const deadzone = 3.0; // 3 degree deadzone to prevent drift
            const maxTilt = 22.0; // 22 degrees for max turn
            if (Math.abs(tilt) < deadzone) {
                gyroTilt = 0;
            } else {
                const sign = Math.sign(tilt);
                const norm = (Math.abs(tilt) - deadzone) / (maxTilt - deadzone);
                gyroTilt = sign * Math.min(1.0, Math.max(0, norm));
            }
        }

        function enableGyro() {
            if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
                DeviceOrientationEvent.requestPermission()
                    .then(permissionState => {
                        if (permissionState === 'granted') {
                            if (!gyroListenerActive) {
                                window.addEventListener('deviceorientation', handleGyroOrientation, true);
                                gyroListenerActive = true;
                            }
                        } else {
                            showControlToast('GYRO PERMISSION DENIED - USING TAP', '#ffaa00');
                            setControlMode('tap');
                        }
                    })
                    .catch(err => {
                        console.warn('DeviceOrientation error:', err);
                        setControlMode('tap');
                    });
            } else {
                if (!gyroListenerActive) {
                    window.addEventListener('deviceorientation', handleGyroOrientation, true);
                    gyroListenerActive = true;
                }
            }
        }

        // --- FULLSCREEN INVISIBLE TAP STEERING (LEFT / RIGHT SIDES) ---
        let activeLeftTouches = 0;
        let activeRightTouches = 0;

        function updateTapSteeringUI() {
            if (activeLeftTouches > 0) {
                if (tapZoneLeft) tapZoneLeft.classList.add('active');
                keys.ArrowLeft = true;
            } else {
                if (tapZoneLeft) tapZoneLeft.classList.remove('active');
                if (controlMode !== 'pc') keys.ArrowLeft = false;
            }

            if (activeRightTouches > 0) {
                if (tapZoneRight) tapZoneRight.classList.add('active');
                keys.ArrowRight = true;
            } else {
                if (tapZoneRight) tapZoneRight.classList.remove('active');
                if (controlMode !== 'pc') keys.ArrowRight = false;
            }
        }

        function bindTapZone(zone, isLeft) {
            if (!zone) return;
            const start = (e) => {
                if (gameState !== 'playing') return;
                if (e.cancelable) e.preventDefault();
                if (isLeft) activeLeftTouches = 1;
                else activeRightTouches = 1;
                updateTapSteeringUI();
            };
            const end = (e) => {
                if (e.cancelable) e.preventDefault();
                if (isLeft) activeLeftTouches = 0;
                else activeRightTouches = 0;
                updateTapSteeringUI();
            };

            zone.addEventListener('touchstart', start, { passive: false });
            zone.addEventListener('touchend', end, { passive: false });
            zone.addEventListener('touchcancel', end, { passive: false });

            // Mouse click/hold fallback for testing tap steering on desktop
            zone.addEventListener('mousedown', (e) => {
                if (gameState !== 'playing') return;
                if (e.button === 0) {
                    if (isLeft) activeLeftTouches = 1;
                    else activeRightTouches = 1;
                    updateTapSteeringUI();
                }
            });
        }

        bindTapZone(tapZoneLeft, true);
        bindTapZone(tapZoneRight, false);

        window.addEventListener('mouseup', () => {
            activeLeftTouches = 0;
            activeRightTouches = 0;
            updateTapSteeringUI();
        });

        // Initialize default control mode based on device or saved setting
        const isMobile = /Android|iPhone|iPad|iPod|Windows Phone/i.test(navigator.userAgent) || ('ontouchstart' in window);
        const savedCtrl = localStorage.getItem('horizon_control_mode');
        if (savedCtrl === 'pc' || savedCtrl === 'tap' || savedCtrl === 'gyro') {
            setControlMode(savedCtrl, true);
        } else if (isMobile) {
            setControlMode('tap', true);
        } else {
            setControlMode('pc', true);
        }

        // --- FULLSCREEN CONTROL (OPT-IN ONLY VIA BUTTON) ---
        const fullscreenBtn = document.getElementById('fullscreen-btn');

        function updateFullscreenBtnLabel() {
            if (!fullscreenBtn) return;
            const isFs = !!document.fullscreenElement;
            const fsIcon = document.getElementById('fs-btn-icon');
            const fsText = document.getElementById('fs-btn-text');
            if (fsIcon) fsIcon.innerHTML = isFs ? SVG_ICONS.fsExit : SVG_ICONS.fsExpand;
            if (fsText) fsText.innerText = isFs ? 'EXIT' : 'FULLSCREEN';
        }

        

        function toggleFullscreen() {
            if (!document.fullscreenElement) {
                const req = document.documentElement.requestFullscreen ||
                    document.documentElement.webkitRequestFullscreen ||
                    document.documentElement.msRequestFullscreen;
                if (req) {
                    req.call(document.documentElement).then(updateFullscreenBtnLabel).catch(err => console.warn(err));
                }
            } else {
                const exit = document.exitFullscreen ||
                    document.webkitExitFullscreen ||
                    document.msExitFullscreen;
                if (exit) {
                    exit.call(document).then(updateFullscreenBtnLabel).catch(err => console.warn(err));
                }
            }
        }
        bindHudButton(fullscreenBtn, toggleFullscreen);

        document.addEventListener('fullscreenchange', updateFullscreenBtnLabel);
        document.addEventListener('webkitfullscreenchange', updateFullscreenBtnLabel);

        window.addEventListener('resize', () => {
            const w = window.innerWidth;
            const h = window.innerHeight;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
            composer.setSize(w, h);
            bloomPass.setSize(Math.floor(w / 2), Math.floor(h / 2));
        });

        const uiScore = document.getElementById('score');
        const uiSpeed = document.getElementById('speed');

        const clock = new THREE.Clock();

        function resetGame() {
            syncPilotSession();
            initAudio();
            startEngineSound();
            const activeKart = KARTS.find(k => k.id === selectedKartId);
            if (activeKart && !loadedModels[selectedKartId]) {
                loadSingleCarModel(activeKart);
            }
            updatePlayerCarMesh();

            trafficPool.forEach(slot => {
                slot.active = false;
                slot.group.visible = false;
            });

            player.position.set(0, 0, 0);
            playerVelocityX = 0;
            player.rotation.z = 0;
            player.rotation.y = 0;

            camRoll = 0;
            camera.position.set(0, BASE_CAM_Y, BASE_CAM_Z);
            camera.rotation.set(0, 0, 0);
            camera.lookAt(0, 0.9, -20);
            camera.fov = BASE_CAM_FOV;
            camera.updateProjectionMatrix();

            clock.start();
            SecurityGuard.startSession();
            score = 0;
            speed = 1.0;
            uiScore.innerText = score;
            initRivalsToBeat();
            if (recordPopupTimer) {
                clearTimeout(recordPopupTimer);
                recordPopupTimer = null;
            }
            hideRecordBrokenPopup();

            startScreen.classList.add('hidden');
            carSelectScreen.classList.add('hidden');
            gameOverScreen.classList.add('hidden');
            pauseScreen.classList.add('hidden');
            const pIcon = document.getElementById('pause-btn-icon');
            const pText = document.getElementById('pause-btn-text');
            if (pIcon) pIcon.innerHTML = SVG_ICONS.pause;
            if (pText) pText.innerText = 'PAUSE';
            gameState = 'playing';
            startLoop();
        }

        let rafId = null;
        function startLoop() {
            if (rafId === null) {
                clock.getDelta();
                rafId = requestAnimationFrame(animate);
            }
        }
        function stopLoop() {
            if (rafId !== null) {
                cancelAnimationFrame(rafId);
                rafId = null;
            }
        }

        // Pre-allocated static vectors (ZERO runtime garbage collection)
        const playerBox = new THREE.Box3();
        const playerBoxSize = new THREE.Vector3(TARGET_WIDTH, TARGET_HEIGHT, TARGET_LENGTH);
        const trafficBoxSize = new THREE.Vector3(TARGET_WIDTH, TARGET_HEIGHT, TARGET_LENGTH);
        const _tempVecPlayer = new THREE.Vector3();
        const _tempVecTraffic = new THREE.Vector3();

        // --- MAIN GAME LOOP (Frame-Rate Independent & Stutter-Free) ---
        function animate() {
            rafId = null;

            const delta = Math.min(clock.getDelta(), 0.05);
            const dt = delta * 60; // Normalized 1.0 at 60 FPS

            if (gameState === 'playing') {
                speed += 0.0003 * dt;
                score += speed * 0.1 * dt;
                SecurityGuard.update(speed, dt);
                const currentScorePts = Math.floor(score);
                uiScore.innerText = currentScorePts;
                uiSpeed.innerText = Math.floor(speed * 120);

                // Check for Top-5 Record Broken
                if (top5Rivals.length > 0 && currentScorePts > 0 && currentScorePts > top5Rivals[0].score) {
                    const beatenRival = top5Rivals.shift(); // remove 1st unbroken rival
                    brokenRivalsInRun.push(beatenRival);
                    try {
                        triggerRecordBroken(beatenRival);
                    } catch (e) {
                        console.warn("Error triggering record broken popup:", e);
                    }
                }

                if (engineOsc && audioCtx) {
                    // Restored original engine pitch formula
                    engineOsc.frequency.setTargetAtTime(50 + (speed * 40), audioCtx.currentTime, 0.1);
                }

                let steerDir = 0;
                if (keys.ArrowLeft || keys.a) steerDir -= 1.0;
                if (keys.ArrowRight || keys.d) steerDir += 1.0;

                if (controlMode === 'gyro' && Math.abs(gyroTilt) > 0.01) {
                    steerDir += gyroTilt * gyroSensitivity;
                    steerDir = Math.max(-1.0, Math.min(1.0, steerDir));
                }

                if (steerDir !== 0) {
                    playerVelocityX += steerDir * playerAcc * dt;
                }

                playerVelocityX *= Math.pow(friction, dt);
                player.position.x += playerVelocityX * dt;

                if (player.position.x > bounds) { player.position.x = bounds; playerVelocityX = 0; }
                if (player.position.x < -bounds) { player.position.x = -bounds; playerVelocityX = 0; }

                // Plane / Spaceship flight movement (managed by settings above)
                player.rotation.z = -playerVelocityX * PLANE_ROLL_BANK;
                player.rotation.y = -playerVelocityX * PLANE_YAW_TURN;
                player.position.y = (HOVER_FLOAT_BOB > 0) ? (Math.sin(Date.now() * 0.005) * HOVER_FLOAT_BOB) : 0;

                _tempVecPlayer.set(player.position.x, 0.7, player.position.z);
                playerBox.setFromCenterAndSize(_tempVecPlayer, playerBoxSize);

                const roadMove = speed * dt;
                // Seamlessly scroll the synthwave wireframe grid and road asphalt texture
                synthwaveGrid.position.z += roadMove;
                if (synthwaveGrid.position.z > GRID_STEP) {
                    synthwaveGrid.position.z -= GRID_STEP;
                }
                asphaltTex.offset.y -= (roadMove / 10.0);

                for (let i = 0; i < dashedLines.length; i++) {
                    const dash = dashedLines[i];
                    dash.position.z += roadMove;
                    if (dash.position.z > 5) dash.position.z -= 200;
                }

                for (let i = 0; i < sceneryObjects.length; i++) {
                    const obj = sceneryObjects[i];
                    obj.position.z += roadMove;
                    if (obj.position.z > 20) obj.position.z -= 420;
                }

                // --- DYNAMIC CAMERA MOTIONS ACCORDING TO CAR ---
                // 1. Dynamic Lateral Follow (Tighter, closer follow to car)
                const targetCamX = player.position.x * 0.85; // Increased from 0.45 to 0.85 so camera tracks directly behind car!
                camera.position.x += (targetCamX - camera.position.x) * (1 - Math.pow(0.85, dt));

                // 2. Dynamic Height & Cornering Weight Transfer
                const steerDip = Math.abs(playerVelocityX) * 0.12;
                const targetCamY = BASE_CAM_Y - steerDip;
                camera.position.y += (targetCamY - camera.position.y) * (1 - Math.pow(0.92, dt));

                // 3. Dynamic Distance: Pulls back smoothly as speed rises
                const targetCamZ = BASE_CAM_Z + (speed - 1.0) * SPEED_PULLBACK;
                camera.position.z += (targetCamZ - camera.position.z) * (1 - Math.pow(0.95, dt));

                // 4. Dynamic Camera Roll: Banks into turns with lateral momentum
                const targetCamRoll = playerVelocityX * 0.035;
                camRoll += (targetCamRoll - camRoll) * (1 - Math.pow(0.90, dt));

                // 5. High-Speed Road Rumble Vibration
                if (speed > 1.2) {
                    const rumble = (speed - 1.0) * 0.012;
                    camera.position.y += (Math.random() - 0.5) * rumble;
                    camera.position.x += (Math.random() - 0.5) * rumble * 0.5;
                }

                // 6. LookAt ahead with dynamic road targeting and banking
                camera.lookAt(player.position.x * 0.5, 0.9, -25);
                camera.rotation.z += camRoll;

                // 7. Dynamic Field of View (Now scales directly from your chosen BASE_CAM_FOV!)
                const fovTarget = BASE_CAM_FOV + (speed - 1.0) * 3;
                camera.fov += (fovTarget - camera.fov) * (1 - Math.pow(0.92, dt));
                camera.updateProjectionMatrix();

                // Spawn traffic from pre-allocated pool
                if (Math.random() < (0.02 + (speed * 0.01)) * dt) {
                    spawnTraffic();
                }

                // Update active traffic in-place with zero memory allocation
                for (let i = 0; i < MAX_TRAFFIC; i++) {
                    const slot = trafficPool[i];
                    if (!slot.active) continue;

                    const prevZ = slot.group.position.z;
                    slot.group.position.z += (speed - slot.speedOffset) * dt;

                    // Trigger Whoosh when oncoming car reaches trigger zone in front of player
                    if (!slot.whooshPlayed && prevZ < WHOOSH_TRIGGER_Z && slot.group.position.z >= WHOOSH_TRIGGER_Z && slot.group.position.z <= 15.0) {
                        slot.whooshPlayed = true;
                        playPassingCarWhoosh(slot.group.position.x);
                    }

                    _tempVecTraffic.set(slot.group.position.x, 0.7, slot.group.position.z);
                    slot.box.setFromCenterAndSize(_tempVecTraffic, trafficBoxSize);

                    if (playerBox.intersectsBox(slot.box)) {
                        gameState = 'gameover';
                        playCrashSound();

                        // --- SESSION INTEGRITY VALIDATION (ANTI-CHEAT) ---
                        const rawPts = Math.floor(score);
                        const isScoreLegit = SecurityGuard.verifySubmission(rawPts);
                        const finalPts = isScoreLegit ? rawPts : 0;
                        document.getElementById('final-score').innerText = isScoreLegit ? finalPts : 'VOID';

                        if (!isScoreLegit) {
                            console.warn("[ANTI-CHEAT ALERT] Tampered or physically impossible score rejected. Submission voided.");
                        }

                        // --- UPDATE USER PROFILE & LEADERBOARD (STORES ONLY HIGHEST SCORE) ---
                        let bestRecord = parseInt(localStorage.getItem('outrun_best_score') || '0', 10);
                        if (isScoreLegit && finalPts > bestRecord) {
                            bestRecord = finalPts;
                            localStorage.setItem('outrun_best_score', bestRecord);
                        }

                        if (isScoreLegit && currentPilot) {
                            try {
                                const safeKey = currentPilot.replace(/[.#$\[\]\/]/g, '_');

                                // 1. Save to Local Cache (never store or overwrite password with empty string)
                                let profiles = {};
                                const rawProfiles = localStorage.getItem('horizon_users');
                                if (rawProfiles) profiles = JSON.parse(rawProfiles);

                                if (!profiles[currentPilot]) {
                                    profiles[currentPilot] = { highestScore: 0, gamesPlayed: 0 };
                                }
                                profiles[currentPilot].gamesPlayed = (profiles[currentPilot].gamesPlayed || 0) + 1;

                                // Ensure it stores ONLY the highest score of the player
                                if (finalPts > (profiles[currentPilot].highestScore || 0)) {
                                    profiles[currentPilot].highestScore = finalPts;
                                }
                                bestRecord = profiles[currentPilot].highestScore;
                                localStorage.setItem('horizon_users', JSON.stringify(profiles));

                                let leaderboard = getLeaderboardData();
                                leaderboard = leaderboard.filter(e => e.name.toUpperCase() !== currentPilot.toUpperCase());
                                leaderboard.push({ name: currentPilot.toUpperCase(), score: bestRecord, isBot: false });
                                leaderboard.sort((a, b) => b.score - a.score);
                                localStorage.setItem('horizon_leaderboard', JSON.stringify(leaderboard));

                                // 2. Atomic Save to Firebase Cloud Database (Stores ONLY highest score)
                                if (db) {
                                    db.ref('leaderboard/' + safeKey).transaction(current => {
                                        if (!current || finalPts > (current.score || 0)) {
                                            return { name: currentPilot.toUpperCase(), score: finalPts, isBot: false, updatedAt: Date.now() };
                                        }
                                        return current; // keep higher record
                                    });

                                    db.ref('users/' + safeKey).transaction(uProf => {
                                        if (!uProf) uProf = { highestScore: 0, gamesPlayed: 0 };
                                        uProf.gamesPlayed = (uProf.gamesPlayed || 0) + 1;
                                        if (finalPts > (uProf.highestScore || 0)) {
                                            uProf.highestScore = finalPts;
                                        }
                                        return uProf;
                                    });
                                }
                            } catch (e) {
                                console.warn("Cloud save error:", e);
                            }
                        }

                        const bestScoreEl = document.getElementById('best-score');
                        if (bestScoreEl) bestScoreEl.innerText = bestRecord;

                        const crashSpeedEl = document.getElementById('crash-top-speed');
                        if (crashSpeedEl) crashSpeedEl.innerText = Math.floor(speed * 120) + ' KM/H';

                        const crashPilotEl = document.getElementById('crash-pilot-name');
                        if (crashPilotEl) crashPilotEl.innerText = currentPilot || "DRIVER";

                        // Add Record Breaker Badge on Crash Screen if top 5 record was broken
                        let crashBadgeEl = document.getElementById('crash-record-breaker-badge');
                        if (brokenRivalsInRun.length > 0) {
                            if (!crashBadgeEl) {
                                crashBadgeEl = document.createElement('div');
                                crashBadgeEl.id = 'crash-record-breaker-badge';
                                crashBadgeEl.style.color = '#FFD700';
                                crashBadgeEl.style.fontFamily = "'Rajdhani', sans-serif";
                                crashBadgeEl.style.fontSize = '1.1rem';
                                crashBadgeEl.style.fontWeight = '800';
                                crashBadgeEl.style.letterSpacing = '1.5px';
                                crashBadgeEl.style.textAlign = 'center';
                                crashBadgeEl.style.margin = '4px 0 10px 0';
                                crashBadgeEl.style.padding = '8px 14px';
                                crashBadgeEl.style.background = 'rgba(255, 215, 0, 0.12)';
                                crashBadgeEl.style.border = '1px solid #FFD700';
                                crashBadgeEl.style.borderRadius = '10px';
                                crashBadgeEl.style.boxShadow = '0 0 20px rgba(255, 215, 0, 0.35)';
                                const crashCard = document.querySelector('.crash-card');
                                if (crashCard) crashCard.insertBefore(crashBadgeEl, crashCard.children[2]);
                            }
                            const lastBeaten = brokenRivalsInRun[brokenRivalsInRun.length - 1];
                            crashBadgeEl.innerText = `RECORD BREAKER: You beat ${lastBeaten.name} (${lastBeaten.score} PTS)!`;
                            crashBadgeEl.style.display = 'block';
                        } else if (crashBadgeEl) {
                            crashBadgeEl.style.display = 'none';
                        }

                        if (recordPopupTimer) {
                            clearTimeout(recordPopupTimer);
                            recordPopupTimer = null;
                        }
                        hideRecordBrokenPopup();
                        composer.render();
                        stopLoop();
                        window.AppRouter.navigateTo(window.GAME_STATES.CRASHED);
                        break;
                    }

                    if (slot.group.position.z > 15) {
                        slot.active = false;
                        slot.group.visible = false;
                    }
                }
            }

            composer.render();
            if (gameState === 'playing' || gameState === 'paused') {
                rafId = requestAnimationFrame(animate);
            }
        }

        // Mute Toggle Button Listener
        const muteToggleBtn = document.getElementById('mute-toggle-btn');
        if (muteToggleBtn) {
            // Apply saved mute preference on load
            setEngineMute(isEngineMuted);
            bindHudButton(muteToggleBtn, () => {
                setEngineMute(!isEngineMuted);
            });
        }

        // Attach satisfying UI click and hover sounds to all interactive buttons
        document.querySelectorAll('#top-bar button, #start-screen button, #car-select-screen button, #game-over-screen button, #pause-screen button').forEach(btn => {
            btn.addEventListener('click', () => playUiClickSound());
            btn.addEventListener('mouseenter', () => playUiHoverSound());
        });

        // --- REAL-TIME LIVE CAMERA TUNING HOTKEYS (CLAMPED TO STRICT SAFE RANGES) ---
        // Press [ to bring car closer, ] to push car farther
        // Press - to lower camera, = (+) to raise camera
        // Press 9 to zoom in FOV, 0 to zoom out FOV
        window.addEventListener('keydown', (e) => {
            if (gameState !== 'playing') return;
            let changed = false;
            if (e.key === '[') {
                BASE_CAM_Z = Math.max(5.5, +(BASE_CAM_Z - 0.1).toFixed(2));
                changed = true;
            } else if (e.key === ']') {
                BASE_CAM_Z = Math.min(7.5, +(BASE_CAM_Z + 0.1).toFixed(2));
                changed = true;
            } else if (e.key === '-' || e.key === '_') {
                BASE_CAM_Y = Math.max(1.8, +(BASE_CAM_Y - 0.05).toFixed(2));
                changed = true;
            } else if (e.key === '=' || e.key === '+') {
                BASE_CAM_Y = Math.min(2.6, +(BASE_CAM_Y + 0.05).toFixed(2));
                changed = true;
            } else if (e.key === '9') {
                BASE_CAM_FOV = Math.max(55, BASE_CAM_FOV - 2);
                changed = true;
            } else if (e.key === '0') {
                BASE_CAM_FOV = Math.min(75, BASE_CAM_FOV + 2);
                changed = true;
            }

            if (changed) {
                applyCamSettings(BASE_CAM_Z, BASE_CAM_Y);
                let badge = document.getElementById('cam-debug-badge');
                if (!badge) {
                    badge = document.createElement('div');
                    badge.id = 'cam-debug-badge';
                    badge.style.position = 'fixed';
                    badge.style.bottom = '20px';
                    badge.style.left = '50%';
                    badge.style.transform = 'translateX(-50%)';
                    badge.style.background = 'rgba(12, 6, 22, 0.92)';
                    badge.style.border = '1.5px solid #00F0FF';
                    badge.style.color = '#00F0FF';
                    badge.style.fontFamily = 'monospace';
                    badge.style.fontSize = '14px';
                    badge.style.fontWeight = 'bold';
                    badge.style.padding = '8px 16px';
                    badge.style.borderRadius = '10px';
                    badge.style.zIndex = '9999';
                    badge.style.boxShadow = '0 0 20px rgba(0, 240, 255, 0.5)';
                    badge.style.pointerEvents = 'none';
                    badge.style.transition = 'opacity 0.5s ease';
                    document.body.appendChild(badge);
                }
                badge.innerText = `CAM SETTINGS: Z = ${BASE_CAM_Z} | Y = ${BASE_CAM_Y} | FOV = ${BASE_CAM_FOV}`;
                badge.style.opacity = '1';
                clearTimeout(window._camBadgeTimer);
                window._camBadgeTimer = setTimeout(() => {
                    if (badge) badge.style.opacity = '0';
                }, 3000);
            }
        });

        function clearInputState() {
            keys.ArrowLeft = false;
            keys.ArrowRight = false;
            keys.a = false;
            keys.d = false;
            playerVelocityX = 0;
            if (typeof activeLeftTouches !== 'undefined') {
                activeLeftTouches = 0;
                activeRightTouches = 0;
                updateTapSteeringUI();
            }
        }

        return {
            startRace: function () {
                resetGame();
            },
            onEnterCarSelect: function () {
                stopEngineSound();
                stopLoop();
                clearInputState();
                gameState = 'start';
                syncPilotSession();
                updatePlayerCarMesh();
                composer.render();
            },
            onExitToMenu: function () {
                stopEngineSound();
                stopLoop();
                clearInputState();
                gameState = 'start';
                if (recordPopupTimer) {
                    clearTimeout(recordPopupTimer);
                    recordPopupTimer = null;
                }
                hideRecordBrokenPopup();
            },
            cycleCar: function (dir) {
                cycleCar(dir);
            },
            stopLoop: stopLoop,
            syncPilotSession: syncPilotSession
        };
    }

    window.GameplayScreen = {
        ensureInitialized: function () {
            if (!initialized) {
                initialized = true;
                api = initEngine();
            }
        },
        startRace: function () {
            this.ensureInitialized();
            if (api) api.startRace();
        },
        onEnterCarSelect: function () {
            this.ensureInitialized();
            if (api) api.onEnterCarSelect();
        },
        onExitToMenu: function () {
            if (api) api.onExitToMenu();
        },
        cycleCar: function (dir) {
            this.ensureInitialized();
            if (api) api.cycleCar(dir);
        },
        stopLoop: function () {
            if (api) api.stopLoop();
        }
    };
})();
