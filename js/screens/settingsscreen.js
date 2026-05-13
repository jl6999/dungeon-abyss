(function(RG) {
    class SettingsScreen {
        constructor(game) {
            this.game = game;
            this._bindButtons();
        }

        _bindButtons() {
            document.getElementById('btn-settings-close').addEventListener('click', () => {
                this.game.changeState(this.game.prevState || 'mainmenu');
            });
            document.getElementById('btn-settings-save').addEventListener('click', () => {
                this._saveSettings();
                this.game.changeState(this.game.prevState || 'mainmenu');
            });
            document.getElementById('btn-delete-save').addEventListener('click', () => {
                if (confirm('Permanently delete all save data? This cannot be undone.')) {
                    RG.SaveManager.deleteSave();
                    alert('Save data deleted.');
                }
            });

            // Tile size change
            document.getElementById('setting-tile-size').addEventListener('change', (e) => {
                const size = parseInt(e.target.value);
                if (RG.game && RG.game.renderer) {
                    RG.game.renderer.setTileSize(size);
                }
            });
        }

        onEnter(params) {
            // Load current settings into UI
            const s = this.game.settings;
            document.getElementById('setting-sfx').checked          = s.sfx !== false;
            document.getElementById('setting-dmg-numbers').checked  = s.dmgNumbers !== false;
            document.getElementById('setting-minimap').checked      = s.minimap !== false;
            document.getElementById('setting-tile-size').value      = s.tileSize || 32;
            document.getElementById('setting-auto-collect').checked = s.autoCollect !== false;
            document.getElementById('setting-auto-potion').checked  = s.autoPotion !== false;
        }

        onExit() {}

        _saveSettings() {
            const s = this.game.settings;
            s.sfx         = document.getElementById('setting-sfx').checked;
            s.dmgNumbers  = document.getElementById('setting-dmg-numbers').checked;
            s.minimap     = document.getElementById('setting-minimap').checked;
            s.tileSize    = parseInt(document.getElementById('setting-tile-size').value);
            s.autoCollect = document.getElementById('setting-auto-collect').checked;
            s.autoPotion  = document.getElementById('setting-auto-potion').checked;

            if (RG.game && RG.game.renderer) {
                RG.game.renderer.setTileSize(s.tileSize);
            }
            RG.SaveManager.saveSettings(s);
        }
    }

    RG.SettingsScreen = SettingsScreen;
})(window.RG);
