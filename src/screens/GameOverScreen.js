// GameOverScreen Component: Crash Telemetry, Reboot, Change Car & Home
(function () {
    let initialized = false;

    const GameOverScreen = {
        init: function () {
            if (initialized) return;
            initialized = true;

            const restartBtn = document.getElementById('restart-btn');
            const restartSelectBtn = document.getElementById('restart-select-btn');
            const crashHomeBtn = document.getElementById('crash-home-btn');

            if (restartBtn) {
                restartBtn.addEventListener('click', () => {
                    window.AppRouter.navigateTo(window.GAME_STATES.PLAYING);
                });
            }

            if (restartSelectBtn) {
                restartSelectBtn.addEventListener('click', () => {
                    window.AppRouter.navigateTo(window.GAME_STATES.CAR_SELECT, { subview: 'grid' });
                });
            }

            if (crashHomeBtn) {
                crashHomeBtn.addEventListener('click', () => {
                    window.AppRouter.navigateTo(window.GAME_STATES.HOME);
                });
            }
        },

        onEnter: function () {
            if (!initialized) this.init();
            const gameOverScreen = document.getElementById('game-over-screen');
            window.AppRouter.animateIn(gameOverScreen);
        }
    };

    window.GameOverScreen = GameOverScreen;
})();
