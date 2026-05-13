(function(RG) {
    RG.SaveManager = {
        SLOT_COUNT: 3,

        _keyForSlot(slot) {
            return RG.CONST.SAVE_KEYS[slot] || ('RG_SAVE_V2_SLOT' + slot);
        },

        // Migrate old single-save format to slot 0 (called once on game init)
        migrateV2toV3() {
            const oldKey = RG.CONST.SAVE_KEY; // 'RG_SAVE_V2'
            const newKey = this._keyForSlot(0);
            if (localStorage.getItem(oldKey) && !localStorage.getItem(newKey)) {
                localStorage.setItem(newKey, localStorage.getItem(oldKey));
                localStorage.removeItem(oldKey);
            }
        },

        save(gameInstance, slot) {
            slot = (slot !== undefined) ? slot : (gameInstance.currentSaveSlot || 0);
            try {
                const data = {
                    version: 3,
                    slot,
                    timestamp: Date.now(),
                    player: gameInstance.player.serialize(),
                    dungeon: gameInstance.dungeon.serialize(),
                    quests: gameInstance.questManager ? gameInstance.questManager.serialize() : null,
                    achievements: gameInstance.achievementManager.serialize(),
                    settings: gameInstance.settings ? { ...gameInstance.settings } : {}
                };
                localStorage.setItem(this._keyForSlot(slot), JSON.stringify(data));
                return true;
            } catch (e) {
                console.error('[SaveManager] Save failed:', e);
                return false;
            }
        },

        load(slot) {
            slot = slot || 0;
            try {
                const raw = localStorage.getItem(this._keyForSlot(slot));
                if (!raw) return null;
                const data = JSON.parse(raw);
                if (!data || !data.player) return null;
                return data;
            } catch (e) {
                console.error('[SaveManager] Load failed:', e);
                return null;
            }
        },

        hasSave(slot) {
            slot = slot || 0;
            return !!localStorage.getItem(this._keyForSlot(slot));
        },

        hasAnySave() {
            for (let i = 0; i < this.SLOT_COUNT; i++) {
                if (this.hasSave(i)) return true;
            }
            return false;
        },

        deleteSave(slot) {
            slot = slot || 0;
            localStorage.removeItem(this._keyForSlot(slot));
        },

        // Returns array of SLOT_COUNT preview objects (or null for empty slots)
        getSlotPreviews() {
            return Array.from({ length: this.SLOT_COUNT }, (_, i) => {
                const raw = localStorage.getItem(this._keyForSlot(i));
                if (!raw) return null;
                try {
                    const d = JSON.parse(raw);
                    return {
                        slot:      i,
                        level:     d.player?.level  || 1,
                        floor:     d.player?.floor  || 1,
                        kills:     d.player?.totalKills || 0,
                        timestamp: d.timestamp || 0
                    };
                } catch { return null; }
            });
        },

        getSettings() {
            try {
                const raw = localStorage.getItem('RG_SETTINGS');
                return raw ? JSON.parse(raw) : null;
            } catch (e) { return null; }
        },

        saveSettings(settings) {
            try {
                localStorage.setItem('RG_SETTINGS', JSON.stringify(settings));
                return true;
            } catch (e) { return false; }
        },

        validate(data) {
            const errors = [];
            if (!data) { errors.push('No data'); return { valid: false, errors }; }
            if (!data.player) errors.push('Missing player data');
            if (!data.dungeon) errors.push('Missing dungeon data');
            if (data.player) {
                if (typeof data.player.level !== 'number') errors.push('Invalid player level');
                if (typeof data.player.hp    !== 'number') errors.push('Invalid player HP');
                if (!Array.isArray(data.player.inventory)) errors.push('Invalid inventory');
                if (!Array.isArray(data.player.floorsCleared)) errors.push('Invalid floorsCleared');
            }
            return { valid: errors.length === 0, errors };
        },

        runtimeCheckSaveLoad(player) {
            const errors = [];
            try {
                const saved  = player.serialize();
                const loaded = RG.Player.deserialize(saved);
                const keys   = ['level', 'xp', 'maxHP', 'maxMP', 'armor', 'damage'];
                for (const k of keys) {
                    if (Math.abs((player[k] || 0) - (loaded[k] || 0)) > 0.01) {
                        errors.push(`${k}: player=${player[k]}, loaded=${loaded[k]}`);
                    }
                }
            } catch (e) {
                errors.push('Serialization exception: ' + e.message);
            }
            return { passed: errors.length === 0, errors };
        }
    };
})(window.RG);
