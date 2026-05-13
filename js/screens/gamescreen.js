(function(RG) {
    class GameScreen {
        constructor(game) {
            this.game = game;
            this._bindButtons();
        }

        _bindButtons() {
            // Pause button
            document.getElementById('btn-pause').addEventListener('click', () => {
                this.game.changeState('paused');
            });
            document.getElementById('btn-menu-ingame').addEventListener('click', () => {
                this.game.changeState('paused');
            });
            // Pause overlay buttons
            document.getElementById('btn-resume').addEventListener('click', () => {
                this.game.changeState('playing');
            });
            document.getElementById('btn-save-quit').addEventListener('click', () => {
                RG.SaveManager.save(this.game);
                this.game.changeState('mainmenu');
            });
            document.getElementById('btn-quit-no-save').addEventListener('click', () => {
                if (confirm('Quit without saving? Progress will be lost.')) {
                    this.game.changeState('mainmenu');
                }
            });
            // Floor select close
            document.getElementById('btn-floor-select-close').addEventListener('click', () => {
                document.getElementById('floor-select-overlay').classList.remove('active');
            });
            // Shop close
            document.getElementById('btn-shop-close').addEventListener('click', () => {
                this.game.closeShop();
            });
        }

        onEnter(params) {
            // Resize canvas to fill available space
            if (this.game.renderer) {
                this.game.renderer.resize();
            }
            // Refresh UI
            if (this.game.uiRenderer) {
                this.game.uiRenderer.updateInventory();
                this.game.uiRenderer.updateQuests();
                this.game.uiRenderer.updateAchievements();
                this.game.uiRenderer.updateStats();
            }
        }

        onExit() {}
    }

    RG.GameScreen = GameScreen;
})(window.RG);
