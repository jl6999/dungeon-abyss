(function(RG) {
    RG.SaveManager = {
        SLOT_COUNT: 20,
        VERSION: 4,

        // Character-name rules: 3-12 chars, alphanumeric only.
        // Single source of truth — mainmenu input, startNewGame, validate(), and QA all use this.
        NAME_REGEX: /^[A-Za-z0-9]{3,12}$/,
        isValidName(s) {
            return typeof s === 'string' && this.NAME_REGEX.test(s);
        },

        _keyForSlot(slot) {
            return RG.CONST.SAVE_KEYS[slot] || (RG.CONST.SAVE_KEY_PREFIX + slot);
        },

        // One-shot purge of legacy V2 saves (the project chose "wipe & start fresh" for the
        // 3→20 slot transition). Runs at most once per browser; gated by SAVE_INIT_FLAG.
        wipeLegacy() {
            if (localStorage.getItem(RG.CONST.SAVE_INIT_FLAG) === '1') return;
            const stale = [];
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                if (k && k.indexOf('RG_SAVE_V2') === 0) stale.push(k);
            }
            for (const k of stale) localStorage.removeItem(k);
            localStorage.setItem(RG.CONST.SAVE_INIT_FLAG, '1');
            if (stale.length) console.log('[SaveManager] wipeLegacy purged ' + stale.length + ' V2 key(s)');
        },

        save(gameInstance, slot) {
            slot = (slot !== undefined) ? slot : (gameInstance.currentSaveSlot || 0);
            try {
                const data = {
                    version: this.VERSION,
                    slot,
                    timestamp: Date.now(),
                    player: gameInstance.player.serialize(),
                    dungeon: gameInstance.dungeon.serialize(),
                    quests: gameInstance.questManager ? gameInstance.questManager.serialize() : null,
                    achievements: gameInstance.achievementManager.serialize(),
                    settings: gameInstance.settings ? { ...gameInstance.settings } : {}
                };
                localStorage.setItem(this._keyForSlot(slot), JSON.stringify(data));

                // Self-validate: re-read the slot and confirm the name round-tripped.
                // Warns only — never throws — so a corrupt slot can't lock the player out.
                try {
                    const back = this.getSlotPreviews()[slot];
                    if (!back || back.name !== gameInstance.player.name) {
                        console.warn('[SaveManager] post-save QA: name mismatch on slot ' + slot,
                                     { expected: gameInstance.player.name, got: back && back.name });
                    }
                } catch (qaErr) {
                    console.warn('[SaveManager] post-save QA threw:', qaErr);
                }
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

        // Returns array of SLOT_COUNT preview objects (or null for empty slots).
        // Preview now carries the character name — that's what the slot card displays.
        getSlotPreviews() {
            return Array.from({ length: this.SLOT_COUNT }, (_, i) => {
                const raw = localStorage.getItem(this._keyForSlot(i));
                if (!raw) return null;
                try {
                    const d = JSON.parse(raw);
                    return {
                        slot:      i,
                        name:      (d.player && d.player.name) || 'Hero',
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
                // Name was added in V4. Old saves are wiped on first run so any save we load
                // here should have a valid name — but we tolerate missing/invalid by falling
                // back at deserialize time rather than rejecting the save.
                if (data.player.name !== undefined && !this.isValidName(data.player.name)) {
                    errors.push('Invalid character name: "' + data.player.name + '"');
                }
            }
            return { valid: errors.length === 0, errors };
        },

        runtimeCheckSaveLoad(player) {
            const errors = [];
            try {
                const saved  = player.serialize();
                const loaded = RG.Player.deserialize(saved);
                const numeric = ['level', 'xp', 'maxHP', 'maxMP', 'armor', 'damage'];
                for (const k of numeric) {
                    if (Math.abs((player[k] || 0) - (loaded[k] || 0)) > 0.01) {
                        errors.push(`${k}: player=${player[k]}, loaded=${loaded[k]}`);
                    }
                }
                // Strings (name) need === comparison, not numeric tolerance.
                if (player.name !== loaded.name) {
                    errors.push(`name: player='${player.name}', loaded='${loaded.name}'`);
                }
            } catch (e) {
                errors.push('Serialization exception: ' + e.message);
            }
            return { passed: errors.length === 0, errors };
        }
    };
})(window.RG);
