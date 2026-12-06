// CarSelectionScreen Component: Pre-Race Showcase Carousel & 10-Car Grid
(function () {
    let initialized = false;

    const CarSelectionScreen = {
        init: function () {
            if (initialized) return;
            initialized = true;

            const startScreen = document.getElementById('start-screen');
            const carSelectScreen = document.getElementById('car-select-screen');
            const pauseScreen = document.getElementById('pause-screen');
            const pauseHeading = document.getElementById('pause-heading');
            const resumeBtn = document.getElementById('resume-btn');

            const startHomeBtn = document.getElementById('start-home-btn');
            const garageHomeBtn = document.getElementById('garage-home-btn');
            const garageSettingsBtn = document.getElementById('garage-settings-btn');
            const selectCarBtn = document.getElementById('select-car-btn');
            const backBtn = document.getElementById('back-btn');
            const confirmCarBtn = document.getElementById('confirm-car-btn');
            const startBtn = document.getElementById('start-btn');

            const cardPrevBtn = document.getElementById('card-prev-btn');
            const cardNextBtn = document.getElementById('card-next-btn');
            const showcaseCard = document.getElementById('car-showcase-card');

            if (startHomeBtn) {
                startHomeBtn.addEventListener('click', () => {
                    window.AppRouter.navigateTo(window.GAME_STATES.HOME);
                });
            }

            if (garageHomeBtn) {
                garageHomeBtn.addEventListener('click', () => {
                    window.AppRouter.navigateTo(window.GAME_STATES.HOME);
                });
            }

            if (garageSettingsBtn) {
                garageSettingsBtn.addEventListener('click', () => {
                    if (pauseHeading) pauseHeading.innerText = 'SETTINGS';
                    if (resumeBtn) resumeBtn.innerText = 'CLOSE SETTINGS';
                    window.AppRouter.animateIn(pauseScreen);
                });
            }

            if (selectCarBtn) {
                selectCarBtn.addEventListener('click', () => {
                    window.AppRouter.hideEl(startScreen);
                    window.AppRouter.animateIn(carSelectScreen);
                });
            }

            if (backBtn) {
                backBtn.addEventListener('click', () => {
                    window.AppRouter.hideEl(carSelectScreen);
                    window.AppRouter.animateIn(startScreen);
                });
            }

            if (confirmCarBtn) {
                confirmCarBtn.addEventListener('click', () => {
                    window.AppRouter.hideEl(carSelectScreen);
                    window.AppRouter.navigateTo(window.GAME_STATES.PLAYING);
                });
            }

            if (startBtn) {
                startBtn.addEventListener('click', () => {
                    window.AppRouter.navigateTo(window.GAME_STATES.PLAYING);
                });
            }

            if (cardPrevBtn) {
                cardPrevBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (window.GameplayScreen) window.GameplayScreen.cycleCar(-1);
                });
            }

            if (cardNextBtn) {
                cardNextBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (window.GameplayScreen) window.GameplayScreen.cycleCar(1);
                });
            }

            if (showcaseCard) {
                let touchStartX = 0;
                showcaseCard.addEventListener('touchstart', e => {
                    touchStartX = e.changedTouches[0].screenX;
                }, { passive: true });

                showcaseCard.addEventListener('touchend', e => {
                    const touchEndX = e.changedTouches[0].screenX;
                    const diff = touchEndX - touchStartX;
                    if (Math.abs(diff) > 40 && window.GameplayScreen) {
                        window.GameplayScreen.cycleCar(diff > 0 ? -1 : 1);
                    }
                }, { passive: true });

                let isDragging = false;
                let mouseStartX = 0;
                showcaseCard.addEventListener('mousedown', e => {
                    isDragging = true;
                    mouseStartX = e.clientX;
                });

                window.addEventListener('mouseup', e => {
                    if (!isDragging) return;
                    isDragging = false;
                    const diff = e.clientX - mouseStartX;
                    if (Math.abs(diff) > 40 && window.GameplayScreen) {
                        window.GameplayScreen.cycleCar(diff > 0 ? -1 : 1);
                    }
                });

                let wheelCooldown = false;
                showcaseCard.addEventListener('wheel', e => {
                    if (wheelCooldown) return;
                    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
                    if (Math.abs(delta) > 20 && window.GameplayScreen) {
                        wheelCooldown = true;
                        window.GameplayScreen.cycleCar(delta > 0 ? 1 : -1);
                        setTimeout(() => { wheelCooldown = false; }, 320);
                    }
                }, { passive: true });
            }

            // Keyboard Navigation while on Car Showcase Screen
            window.addEventListener('keydown', e => {
                if (
                    window.AppRouter.state.currentScreen === window.GAME_STATES.CAR_SELECT &&
                    startScreen && !startScreen.classList.contains('hidden') &&
                    pauseScreen && pauseScreen.classList.contains('hidden')
                ) {
                    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
                        if (window.GameplayScreen) window.GameplayScreen.cycleCar(-1);
                    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
                        if (window.GameplayScreen) window.GameplayScreen.cycleCar(1);
                    } else if (e.key === 'Enter') {
                        window.AppRouter.navigateTo(window.GAME_STATES.PLAYING);
                    }
                }
            });
        },

        onEnter: function (options) {
            if (!initialized) this.init();
            options = options || {};

            const startScreen = document.getElementById('start-screen');
            const carSelectScreen = document.getElementById('car-select-screen');
            const gameOverScreen = document.getElementById('game-over-screen');
            const pauseScreen = document.getElementById('pause-screen');
            const pauseHeading = document.getElementById('pause-heading');
            const resumeBtn = document.getElementById('resume-btn');

            window.AppRouter.hideEl(gameOverScreen);
            window.AppRouter.hideEl(pauseScreen);

            if (options.subview === 'grid') {
                window.AppRouter.hideEl(startScreen);
                window.AppRouter.animateIn(carSelectScreen);
            } else {
                window.AppRouter.hideEl(carSelectScreen);
                window.AppRouter.animateIn(startScreen);
            }

            if (options.openSettings && pauseScreen) {
                if (pauseHeading) pauseHeading.innerText = 'SETTINGS';
                if (resumeBtn) resumeBtn.innerText = 'CLOSE SETTINGS';
                window.AppRouter.animateIn(pauseScreen);
            }
        }
    };

    window.CarSelectionScreen = CarSelectionScreen;
})();
