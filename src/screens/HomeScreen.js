// HomeScreen Component: Pilot Authentication, Profile Card, Leaderboard & Fullscreen
(function () {
    let initialized = false;

    const HomeScreen = {
        init: function () {
            if (initialized) return;
            initialized = true;

            const usernameInput = document.getElementById('username');
            const passwordInput = document.getElementById('password');
            const loginBtn = document.getElementById('login-btn');
            const startGameBtn = document.getElementById('start-game-btn');
            const profStartGameBtn = document.getElementById('prof-start-game-btn');
            const lbStartGameBtn = document.getElementById('lb-start-game-btn');
            const logoutBtn = document.getElementById('logout-btn');
            const toast = document.getElementById('toast');

            const tabAuthBtn = document.getElementById('tab-auth-btn');
            const tabLeaderboardBtn = document.getElementById('tab-leaderboard-btn');
            const pilotView = document.getElementById('pilot-view');
            const leaderboardView = document.getElementById('leaderboard-view');
            const authFormBox = document.getElementById('auth-form-box');
            const profileCardBox = document.getElementById('profile-card-box');

            const profDisplayName = document.getElementById('prof-display-name');
            const profDisplayScore = document.getElementById('prof-display-score');
            const profDisplayRank = document.getElementById('prof-display-rank');
            const leaderboardListContainer = document.getElementById('leaderboard-list-container');

            const db = window.AppRouter.getDB();

            function getLeaderboardData() {
                try {
                    const stored = localStorage.getItem('horizon_leaderboard');
                    if (stored) return JSON.parse(stored);
                } catch (e) { }
                const defaults = [
                    { name: "PHANTOM_99", score: 1200, isBot: true },
                    { name: "CYBER_VIPER", score: 850, isBot: true },
                    { name: "NEON_BLAZE", score: 600, isBot: true },
                    { name: "SHADOW_RUN", score: 420, isBot: true },
                    { name: "SOLAR_DRIFT", score: 250, isBot: true }
                ];
                localStorage.setItem('horizon_leaderboard', JSON.stringify(defaults));
                return defaults;
            }

            if (db) {
                db.ref('leaderboard').on('value', (snap) => {
                    const val = snap.val();
                    if (val) {
                        const list = Object.values(val);
                        list.sort((a, b) => b.score - a.score);
                        localStorage.setItem('horizon_leaderboard', JSON.stringify(list));
                        if (leaderboardView && leaderboardView.style.display !== 'none') renderLeaderboard();
                        refreshUI();
                    }
                });
            }

            function getUserProfiles() {
                try {
                    const stored = localStorage.getItem('horizon_users');
                    if (stored) return JSON.parse(stored);
                } catch (e) { }
                return {};
            }

            function saveUserProfiles(profiles) {
                localStorage.setItem('horizon_users', JSON.stringify(profiles));
            }

            function getCurrentUser() {
                return localStorage.getItem('horizon_current_user') || '';
            }

            function clearCredentials() {
                if (usernameInput) usernameInput.value = '';
                if (passwordInput) passwordInput.value = '';
            }

            function refreshUI() {
                const currentUser = getCurrentUser();
                const profiles = getUserProfiles();

                if (currentUser && profiles[currentUser]) {
                    authFormBox.style.display = 'none';
                    profileCardBox.style.display = 'flex';

                    profDisplayName.innerText = currentUser;
                    profDisplayScore.innerText = `${(profiles[currentUser].highestScore || 0).toLocaleString()} PTS`;

                    const lb = getLeaderboardData().sort((a, b) => b.score - a.score);
                    const rankIdx = lb.findIndex(entry => entry.name.toUpperCase() === currentUser.toUpperCase());
                    profDisplayRank.innerText = rankIdx !== -1 ? `#${rankIdx + 1}` : 'UNRANKED';
                } else {
                    authFormBox.style.display = 'flex';
                    profileCardBox.style.display = 'none';
                    clearCredentials();
                }
            }

            function renderLeaderboard() {
                const lb = getLeaderboardData().sort((a, b) => b.score - a.score).slice(0, 5);
                const currentUser = getCurrentUser().toUpperCase();
                leaderboardListContainer.innerHTML = '';

                lb.forEach((entry, index) => {
                    const rank = index + 1;
                    const row = document.createElement('div');
                    let rankClass = '';
                    if (rank === 1) rankClass = 'rank-1';
                    else if (rank === 2) rankClass = 'rank-2';
                    else if (rank === 3) rankClass = 'rank-3';

                    const isCurrentUser = (entry.name.toUpperCase() === currentUser);
                    row.className = `leaderboard-row ${rankClass} ${isCurrentUser ? 'current-user-row' : ''}`;

                    const rankBadge = `#${rank}`;
                    const safeName = String(entry.name || 'PILOT')
                        .replace(/&/g, '&amp;')
                        .replace(/</g, '&lt;')
                        .replace(/>/g, '&gt;')
                        .replace(/"/g, '&quot;')
                        .replace(/'/g, '&#39;');
                    row.innerHTML = `
                        <div class="lb-left">
                            <span class="lb-rank">${rankBadge}</span>
                            <span class="lb-name">
                                ${safeName}
                                ${isCurrentUser ? '<span class="you-tag">YOU</span>' : ''}
                            </span>
                        </div>
                        <span class="lb-score">${Number(entry.score || 0).toLocaleString()} PTS</span>
                    `;
                    leaderboardListContainer.appendChild(row);
                });
            }

            async function hashPassword(password) {
                const msgBuffer = new TextEncoder().encode(password + "_EOH_SALT_99");
                if (window.crypto && window.crypto.subtle) {
                    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
                    const hashArray = Array.from(new Uint8Array(hashBuffer));
                    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
                }
                let hash = 0;
                for (let i = 0; i < password.length; i++) {
                    hash = ((hash << 5) - hash) + password.charCodeAt(i);
                    hash |= 0;
                }
                return "h_" + Math.abs(hash).toString(16);
            }

            function showToast(msg, color) {
                if (!toast) return;
                toast.innerText = msg;
                toast.style.color = color || '#FFF8F0';
            }

            function launchHighway() {
                window.AppRouter.navigateTo(window.GAME_STATES.CAR_SELECT);
            }

            async function handleAuth(launchOnSuccess = false) {
                const user = usernameInput.value.trim().toUpperCase();
                const pass = passwordInput.value;

                if (!user) {
                    showToast('PLEASE ENTER PILOT USERNAME', '#FF38C8');
                    return;
                }

                if (user.length < 2) {
                    showToast('USERNAME MUST BE AT LEAST 2 CHARACTERS', '#FF38C8');
                    return;
                }

                if (!/^[A-Z0-9_-]{2,15}$/.test(user)) {
                    showToast('USE ONLY LETTERS, NUMBERS, _ OR -', '#FF38C8');
                    return;
                }

                if (!pass) {
                    showToast('PLEASE ENTER PASSWORD', '#FF38C8');
                    return;
                }

                showToast('VERIFYING IN CLOUD...', '#00F0FF');

                const safeKey = user.replace(/[.#$\[\]\/]/g, '_');
                const passHash = await hashPassword(pass);
                const localProfiles = getUserProfiles();
                let cloudProfile = null;

                if (db) {
                    try {
                        const snap = await db.ref('users/' + safeKey).once('value');
                        cloudProfile = snap.val();
                    } catch (err) {
                        console.warn("Firebase read fallback to local:", err);
                    }
                }

                const existingProfile = cloudProfile || localProfiles[user];

                if (existingProfile) {
                    const validPass = existingProfile.passwordHash
                        ? (existingProfile.passwordHash === passHash)
                        : (existingProfile.password === pass);

                    if (!validPass) {
                        showToast('INCORRECT PASSWORD FOR THIS PILOT', '#FF38C8');
                        return;
                    }

                    if (!existingProfile.passwordHash) {
                        existingProfile.passwordHash = passHash;
                        delete existingProfile.password;
                    }

                    localProfiles[user] = existingProfile;
                    saveUserProfiles(localProfiles);

                    if (db) {
                        try {
                            await db.ref('users/' + safeKey).update({ passwordHash: passHash });
                        } catch (e) { }
                    }

                    localStorage.setItem('horizon_current_user', user);
                    localStorage.setItem('outrun_pilot', user);
                    showToast(`WELCOME BACK, PILOT ${user}`, '#FF9D32');
                    refreshUI();

                    if (launchOnSuccess) {
                        setTimeout(() => { launchHighway(); }, 220);
                    }
                } else {
                    const newProfile = {
                        passwordHash: passHash,
                        highestScore: 0,
                        gamesPlayed: 0,
                        createdAt: Date.now()
                    };

                    if (db) {
                        try {
                            await db.ref('users/' + safeKey).set(newProfile);
                        } catch (e) {
                            console.warn("Error saving new user to Firebase:", e);
                        }
                    }

                    localProfiles[user] = newProfile;
                    saveUserProfiles(localProfiles);

                    localStorage.setItem('horizon_current_user', user);
                    localStorage.setItem('outrun_pilot', user);
                    showToast(`PROFILE CREATED IN CLOUD • WELCOME PILOT ${user}`, '#00F0FF');
                    refreshUI();

                    if (launchOnSuccess) {
                        setTimeout(() => { launchHighway(); }, 220);
                    }
                }
            }

            // Event Listeners
            loginBtn.addEventListener('click', () => handleAuth(false));
            startGameBtn.addEventListener('click', () => {
                const user = usernameInput.value.trim().toUpperCase();
                if (user) {
                    handleAuth(true);
                } else {
                    localStorage.removeItem('horizon_current_user');
                    localStorage.removeItem('outrun_pilot');
                    showToast('LAUNCHING AS GUEST PILOT...', '#FF9D32');
                    setTimeout(() => { launchHighway(); }, 180);
                }
            });

            profStartGameBtn.addEventListener('click', () => {
                showToast('IGNITING ENGINES...', '#FF9D32');
                setTimeout(() => { launchHighway(); }, 180);
            });

            lbStartGameBtn.addEventListener('click', () => {
                showToast('IGNITING ENGINES...', '#FF9D32');
                setTimeout(() => { launchHighway(); }, 180);
            });

            logoutBtn.addEventListener('click', () => {
                localStorage.removeItem('horizon_current_user');
                localStorage.removeItem('outrun_pilot');
                showToast('PILOT LOGGED OUT', '#FFF8F0');
                refreshUI();
            });

            tabAuthBtn.addEventListener('click', () => {
                tabAuthBtn.classList.add('active');
                tabLeaderboardBtn.classList.remove('active');
                pilotView.style.display = 'flex';
                leaderboardView.style.display = 'none';
            });

            tabLeaderboardBtn.addEventListener('click', () => {
                tabLeaderboardBtn.classList.add('active');
                tabAuthBtn.classList.remove('active');
                pilotView.style.display = 'none';
                leaderboardView.style.display = 'flex';
                renderLeaderboard();
            });

            [usernameInput, passwordInput].forEach(input => {
                input.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' && window.AppRouter.state.currentScreen === window.GAME_STATES.HOME) {
                        handleAuth(true);
                    }
                });
            });

            // Home UI Button Sounds (select.mp3)
            let uiAudioCtx = null;
            let homeSelectBuffer = null;
            const homeSelectFallback = new Audio('game assets/select.mp3');
            homeSelectFallback.preload = 'auto';

            function loadHomeSfx() {
                if (!uiAudioCtx || homeSelectBuffer) return;
                fetch('game assets/select.mp3')
                    .then(res => res.arrayBuffer())
                    .then(buf => uiAudioCtx.decodeAudioData(buf))
                    .then(decoded => { homeSelectBuffer = decoded; })
                    .catch(() => { });
            }

            function playHomeClickSound() {
                if (!uiAudioCtx) {
                    try { uiAudioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
                }
                if (uiAudioCtx.state === 'suspended') uiAudioCtx.resume();
                loadHomeSfx();
                try {
                    if (homeSelectBuffer) {
                        const src = uiAudioCtx.createBufferSource();
                        src.buffer = homeSelectBuffer;
                        const gain = uiAudioCtx.createGain();
                        gain.gain.setValueAtTime(0.85, uiAudioCtx.currentTime);
                        src.connect(gain);
                        gain.connect(uiAudioCtx.destination);
                        src.start(0);
                    } else {
                        const clone = homeSelectFallback.cloneNode();
                        clone.volume = 0.85;
                        clone.play().catch(() => { });
                    }
                } catch (e) { }
            }

            function playHomeHoverSound() {
                if (!uiAudioCtx) return;
                if (uiAudioCtx.state === 'suspended') uiAudioCtx.resume();
                try {
                    const osc = uiAudioCtx.createOscillator();
                    const gain = uiAudioCtx.createGain();
                    osc.type = 'triangle';
                    osc.frequency.setValueAtTime(700, uiAudioCtx.currentTime);
                    gain.gain.setValueAtTime(0.035, uiAudioCtx.currentTime);
                    gain.gain.exponentialRampToValueAtTime(0.001, uiAudioCtx.currentTime + 0.03);
                    osc.connect(gain);
                    gain.connect(uiAudioCtx.destination);
                    osc.start();
                    osc.stop(uiAudioCtx.currentTime + 0.035);
                } catch (e) { }
            }

            const homeScreenRoot = document.getElementById('home-screen');
            if (homeScreenRoot) {
                homeScreenRoot.querySelectorAll('button, .card-tab-btn, .btn-login, .btn-start-game, .home-fs-btn').forEach(btn => {
                    btn.addEventListener('click', () => playHomeClickSound());
                    btn.addEventListener('mouseenter', () => playHomeHoverSound());
                });
            }

            // Manual Fullscreen Button Support
            const homeFsBtn = document.getElementById('home-fullscreen-btn');
            function updateHomeFsBtnLabel() {
                if (!homeFsBtn) return;
                const span = homeFsBtn.querySelector('span');
                if (span) span.innerText = document.fullscreenElement ? 'EXIT FULL' : 'FULLSCREEN';
            }

            if (homeFsBtn) {
                homeFsBtn.addEventListener('click', () => {
                    if (!document.fullscreenElement) {
                        const req = document.documentElement.requestFullscreen ||
                            document.documentElement.webkitRequestFullscreen ||
                            document.documentElement.msRequestFullscreen;
                        if (req) {
                            req.call(document.documentElement).then(updateHomeFsBtnLabel).catch(err => console.warn(err));
                        }
                    } else {
                        const exit = document.exitFullscreen ||
                            document.webkitExitFullscreen ||
                            document.msExitFullscreen;
                        if (exit) {
                            exit.call(document).then(updateHomeFsBtnLabel).catch(err => console.warn(err));
                        }
                    }
                });
            }

            document.addEventListener('fullscreenchange', updateHomeFsBtnLabel);
            document.addEventListener('webkitfullscreenchange', updateHomeFsBtnLabel);

            this._refreshUI = refreshUI;
            this._renderLeaderboard = renderLeaderboard;
            this._updateFsLabel = updateHomeFsBtnLabel;

            refreshUI();
        },

        onEnter: function () {
            if (!initialized) this.init();
            if (this._refreshUI) this._refreshUI();
            if (this._renderLeaderboard) this._renderLeaderboard();
            if (this._updateFsLabel) this._updateFsLabel();
        }
    };

    window.HomeScreen = HomeScreen;
})();
