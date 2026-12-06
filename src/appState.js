// Centralized SPA State & Screen Transition Manager for End of Horizon
window.GAME_STATES = {
    HOME: 'home',
    CAR_SELECT: 'car_select',
    PLAYING: 'playing',
    CRASHED: 'crashed'
};

(function () {
    const STATES = window.GAME_STATES;

    const AppState = {
        currentScreen: STATES.HOME,
        isInitialized: false
    };

    // Shared Firebase Realtime Database singleton
    function getSharedFirebaseConfig() {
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
                appId: "1:127826316866:web:0497f854d409e33d8b8911",
                measurementId: "G-90J9W6G3DF"
            };
        } catch (e) {
            return null;
        }
    }

    function getSharedDB() {
        if (window.EOH_DB) return window.EOH_DB;
        try {
            if (typeof firebase !== 'undefined') {
                const fbConfig = getSharedFirebaseConfig();
                if (fbConfig && !firebase.apps.length) {
                    firebase.initializeApp(fbConfig);
                }
                if (firebase.apps.length) {
                    window.EOH_DB = firebase.database();
                    console.log("Firebase Cloud Realtime Database connected securely.");
                }
            }
        } catch (e) {
            console.warn("Firebase Cloud Database connection fallback:", e);
        }
        return window.EOH_DB || null;
    }

    function animateElementIn(el) {
        if (!el) return;
        el.classList.remove('hidden', 'spa-hidden', 'spa-exiting');
        el.classList.remove('spa-entering');
        void el.offsetWidth;
        el.classList.add('spa-entering');
    }

    function hideElement(el) {
        if (!el) return;
        el.classList.remove('spa-entering');
        el.classList.add('hidden');
    }

    const AppRouter = {
        state: AppState,
        getDB: getSharedDB,
        animateIn: animateElementIn,
        hideEl: hideElement,

        navigateTo: function (nextState, options) {
            options = options || {};
            const prevState = AppState.currentScreen;
            AppState.currentScreen = nextState;

            const homeScreenEl = document.getElementById('home-screen');
            const topBarEl = document.getElementById('top-bar');
            const startScreenEl = document.getElementById('start-screen');
            const carSelectEl = document.getElementById('car-select-screen');
            const gameOverEl = document.getElementById('game-over-screen');
            const pauseEl = document.getElementById('pause-screen');
            const gameStageEl = document.getElementById('gameplay-stage');

            // Update URL hash cleanly without page reload
            try {
                let targetHash = '#home';
                if (nextState === STATES.CAR_SELECT) targetHash = '#car-select';
                else if (nextState === STATES.PLAYING) targetHash = '#race';
                else if (nextState === STATES.CRASHED) targetHash = '#crashed';
                if (window.location.hash !== targetHash) {
                    history.replaceState({ screen: nextState }, '', targetHash);
                }
            } catch (e) { }

            if (nextState === STATES.HOME) {
                if (window.GameplayScreen) {
                    window.GameplayScreen.onExitToMenu();
                }
                hideElement(startScreenEl);
                hideElement(carSelectEl);
                hideElement(gameOverEl);
                hideElement(pauseEl);
                if (topBarEl) topBarEl.classList.add('spa-hidden');
                if (gameStageEl) gameStageEl.classList.add('spa-hidden');

                animateElementIn(homeScreenEl);
                if (window.HomeScreen) window.HomeScreen.onEnter();
            } else if (nextState === STATES.CAR_SELECT) {
                hideElement(homeScreenEl);
                if (gameStageEl) gameStageEl.classList.remove('spa-hidden');
                if (topBarEl) topBarEl.classList.remove('spa-hidden');

                if (window.GameplayScreen) {
                    window.GameplayScreen.ensureInitialized();
                    window.GameplayScreen.onEnterCarSelect();
                }
                if (window.CarSelectionScreen) {
                    window.CarSelectionScreen.onEnter(options);
                }
            } else if (nextState === STATES.PLAYING) {
                hideElement(homeScreenEl);
                if (gameStageEl) gameStageEl.classList.remove('spa-hidden');
                if (topBarEl) topBarEl.classList.remove('spa-hidden');

                if (window.GameplayScreen) {
                    window.GameplayScreen.ensureInitialized();
                    window.GameplayScreen.startRace();
                }
            } else if (nextState === STATES.CRASHED) {
                hideElement(homeScreenEl);
                if (gameStageEl) gameStageEl.classList.remove('spa-hidden');
                if (topBarEl) topBarEl.classList.remove('spa-hidden');

                if (window.GameOverScreen) {
                    window.GameOverScreen.onEnter();
                }
            }

            if (prevState !== nextState) {
                window.dispatchEvent(new CustomEvent('eoh:screenchange', {
                    detail: { from: prevState, to: nextState }
                }));
            }
        },

        boot: function () {
            if (AppState.isInitialized) return;
            AppState.isInitialized = true;

            getSharedDB();

            if (window.HomeScreen) window.HomeScreen.init();
            if (window.CarSelectionScreen) window.CarSelectionScreen.init();
            if (window.GameOverScreen) window.GameOverScreen.init();

            // Handle initial URL parameters / hash safely on refresh
            const params = new URLSearchParams(window.location.search);
            const hash = (window.location.hash || '').toLowerCase();

            if (params.get('autostart') === '1') {
                this.navigateTo(STATES.PLAYING);
            } else if (hash.includes('car-select') || hash.includes('select=') || hash.includes('settings')) {
                this.navigateTo(STATES.CAR_SELECT, {
                    openSettings: hash.includes('settings')
                });
            } else {
                this.navigateTo(STATES.HOME);
            }
        }
    };

    window.AppRouter = AppRouter;
})();
