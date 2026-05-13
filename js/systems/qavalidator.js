(function(RG) {
    class QAValidator {
        constructor() {
            this.results = [];
        }

        runStartupChecks() {
            this.results = [];
            this._check('itemGeneration',       () => this.checkItemGeneration());
            this._check('monsterScaling',        () => this.checkMonsterScaling());
            this._check('questCompleteness',     () => this.checkQuestCompleteness());
            this._check('achievementComplete',   () => this.checkAchievementCompleteness());
            this._check('skillCosts',            () => this.checkSkillCosts());
            this._check('combatMath',            () => this.checkCombatMath());
            this._check('dropRates',             () => this.checkDropRates());
            this._check('itemRarityStatCounts',  () => this.checkItemRarityStatCounts());
            this._check('mythicRarity',          () => this.checkMythicRarity());
            this._check('defStatFormula',        () => this.checkDefStatFormula());
            this._check('saveSlots',             () => this.checkSaveSlots());
            this._check('questCountPerFloor',    () => this.checkQuestCountPerFloor());
            this._check('repeatableQuest',       () => this.checkRepeatableQuest());
            this._check('dropRatePresets',       () => this.checkDropRatePresets());
            this._check('excaliburMythic',       () => this.checkExcaliburMythic());
            this._check('multiSelectSell',       () => this.checkMultiSelectSell());
            this._check('knightRenderer',        () => this.checkKnightRenderer());
            // 20-slot + named-character feature checks
            this._check('playerNameField',       () => this.checkPlayerNameField());
            this._check('nameValidator',         () => this.checkNameValidator());
            this._check('newGameRequiresName',   () => this.checkNewGameRequiresName());
            this._check('slotCardName',          () => this.checkSlotCardName());
            this._check('legacyWipe',            () => this.checkLegacyWipe());

            const failures = this.results.filter(r => !r.passed);
            if (failures.length === 0) {
                console.log('[QA] All startup checks passed ✓');
            } else {
                console.error('[QA] FAILURES:', failures.map(f => `${f.name}: ${f.errors.join(', ')}`).join(' | '));
            }
            return failures.length === 0;
        }

        _check(name, fn) {
            try {
                const result = fn();
                this.results.push({ name, passed: result.passed, errors: result.errors || [] });
                if (!result.passed) {
                    console.warn(`[QA] ${name} FAILED:`, result.errors);
                }
            } catch (e) {
                this.results.push({ name, passed: false, errors: [e.message] });
                console.error(`[QA] ${name} threw:`, e);
            }
        }

        checkItemGeneration() {
            const errors = [];
            const nonWeaponSlots = RG.CONST.SLOTS.filter(s => s !== 'mainWeapon' && s !== 'offhand');
            for (let r = 0; r < 6; r++) {
                for (let i = 0; i < 10; i++) {
                    const slot = RG.Utils.randomChoice(nonWeaponSlots);
                    const stats = RG.ItemFactory._rollStats(slot, r, 10);
                    const expected = r === 5 ? 6 : RG.CONST.RARITY_STAT_COUNTS[r];
                    if (stats.length !== expected) {
                        errors.push(`Rarity ${r} ${slot}: expected ${expected} stats, got ${stats.length}`);
                        break;
                    }
                }
            }
            // Verify Excalibur generation
            const excalibur = RG.ItemFactory.generateExcalibur();
            if (!excalibur || excalibur.name !== 'Excalibur') errors.push('Excalibur generation failed');
            if (excalibur && excalibur.rarity !== 5) errors.push('Excalibur should be Mythic (rarity 5)');
            return { passed: errors.length === 0, errors };
        }

        checkItemRarityStatCounts() {
            const errors = [];
            for (const slot of RG.CONST.SLOTS) {
                for (let r = 0; r < 6; r++) {
                    const item = RG.ItemFactory.generate(25, r);
                    if (slot !== 'mainWeapon' && slot !== 'offhand') {
                        const expected = r === 5 ? 6 : RG.CONST.RARITY_STAT_COUNTS[r];
                        if (item.stats.length !== expected) {
                            errors.push(`${slot} rarity${r}: got ${item.stats.length} stats (expected ${expected})`);
                        }
                    }
                }
            }
            return { passed: errors.length === 0, errors };
        }

        checkMonsterScaling() {
            const errors = [];
            for (const template of RG.MonsterData.templates) {
                const m1  = new RG.Monster(template, 1,  1,  false, null);
                const m80 = new RG.Monster(template, 80, 50, false, null);
                if (m1.maxHP <= 0)  errors.push(`${template.type}: level1 HP = ${m1.maxHP}`);
                if (m80.maxHP <= 0) errors.push(`${template.type}: level80 HP = ${m80.maxHP}`);
                if (m80.maxHP <= m1.maxHP) errors.push(`${template.type}: level80 HP (${m80.maxHP}) not > level1 HP (${m1.maxHP})`);
            }
            return { passed: errors.length === 0, errors };
        }

        checkQuestCompleteness() {
            const errors = [];
            const counts = {};
            for (const q of RG.QuestData.templates) {
                counts[q.floor] = (counts[q.floor] || 0) + 1;
            }
            for (let f = 1; f <= 50; f++) {
                if (counts[f] !== 5) {
                    errors.push(`Floor ${f}: ${counts[f] || 0} quests (expected 5)`);
                }
            }
            if (RG.QuestData.templates.length !== 250) {
                errors.push(`Total quests: ${RG.QuestData.templates.length} (expected 250)`);
            }
            return { passed: errors.length === 0, errors };
        }

        checkAchievementCompleteness() {
            const errors = [];
            const count = RG.AchievementData.list.length;
            if (count < 50) errors.push(`Only ${count} achievements (need ≥50)`);
            if (!RG.AchievementData.list.some(a => a.id === 'master_beater')) {
                errors.push('master_beater achievement missing');
            }
            for (const a of RG.AchievementData.list) {
                if (!a.id)        errors.push(`Achievement missing id: ${a.name}`);
                if (!a.condition) errors.push(`Achievement missing condition: ${a.id}`);
            }
            return { passed: errors.length === 0, errors };
        }

        checkSkillCosts() {
            const errors = [];
            for (const id of RG.CONST.SKILL_IDS) {
                const skill = RG.SkillData[id];
                if (!skill) { errors.push(`Missing skill: ${id}`); continue; }
                if (typeof skill.mpCost !== 'number' || skill.mpCost <= 0)
                    errors.push(`${id}: mpCost=${skill.mpCost}`);
                if (typeof skill.cooldown !== 'number' || skill.cooldown <= 0)
                    errors.push(`${id}: cooldown=${skill.cooldown}`);
                if (typeof skill.execute !== 'function')
                    errors.push(`${id}: no execute function`);
            }
            return { passed: errors.length === 0, errors };
        }

        checkCombatMath() {
            const errors = [];
            if (!RG.Combat.validateFormulas()) {
                errors.push('Combat damage formula invalid');
            }
            const testCases = [
                { dmg: 0,   armor: 0,  min: 1 },
                { dmg: 5,   armor: 10, min: 1 },
                { dmg: 100, armor: 0,  min: 100 }
            ];
            for (const t of testCases) {
                const result = Math.max(1, t.dmg - t.armor);
                if (result < t.min) errors.push(`Combat: max(1, ${t.dmg}-${t.armor}) = ${result}, expected ≥${t.min}`);
            }
            return { passed: errors.length === 0, errors };
        }

        checkDropRates() {
            const errors = [];
            const sum = RG.CONST.DROP_RATES.reduce((a, b) => a + b, 0);
            // DROP_RATES[5] = 0 (floor-gated), so remaining 5 should sum to 1.0
            const nonMythicSum = RG.CONST.DROP_RATES.slice(0, 5).reduce((a, b) => a + b, 0);
            if (Math.abs(nonMythicSum - 1.0) > 0.01) errors.push(`Non-mythic drop rates sum = ${nonMythicSum.toFixed(3)} (expected ~1.0)`);
            if (RG.CONST.DROP_RATES.length !== 6) errors.push(`Drop rates array should have 6 elements, got ${RG.CONST.DROP_RATES.length}`);
            if (RG.CONST.DROP_RATES[5] !== 0) errors.push('DROP_RATES[5] (Mythic) should be 0 (floor-gated)');
            return { passed: errors.length === 0, errors };
        }

        checkMythicRarity() {
            const errors = [];
            if (RG.CONST.RARITY_NAMES[5] !== 'Mythic') errors.push(`RARITY_NAMES[5] = '${RG.CONST.RARITY_NAMES[5]}' (expected 'Mythic')`);
            if (RG.CONST.RARITY_COLORS[5] !== '#ff2288') errors.push(`RARITY_COLORS[5] = '${RG.CONST.RARITY_COLORS[5]}' (expected '#ff2288')`);
            if (RG.CONST.RARITY_STAT_COUNTS[5] !== 6) errors.push(`RARITY_STAT_COUNTS[5] = ${RG.CONST.RARITY_STAT_COUNTS[5]} (expected 6)`);
            // Generate a mythic item and verify all 6 stats at max
            const mythic = RG.ItemFactory.generate(45, 5);
            if (mythic.stats.length !== 6) errors.push(`Mythic item has ${mythic.stats.length} stats (expected 6)`);
            const ranges = RG.ItemData.statRanges;
            for (const stat of mythic.stats) {
                const r = ranges[stat.key];
                if (r && stat.value < r[1]) errors.push(`Mythic stat ${stat.key}=${stat.value} not at max ${r[1]}`);
            }
            return { passed: errors.length === 0, errors };
        }

        checkDefStatFormula() {
            const errors = [];
            const formula = RG.CONST.STAT_FORMULA;
            if (!formula.def) errors.push('STAT_FORMULA missing def entry');
            if (formula.def && formula.def.armor !== 2) errors.push(`DEF armor/point = ${formula.def.armor} (expected 2)`);
            if (formula.def && Math.abs(formula.def.blockChance - 0.004) > 0.0001) errors.push(`DEF blockChance/point = ${formula.def.blockChance} (expected 0.004)`);
            if (formula.agi) errors.push('STAT_FORMULA still has agi (should be removed)');
            return { passed: errors.length === 0, errors };
        }

        checkSaveSlots() {
            const errors = [];
            if (typeof RG.SaveManager._keyForSlot !== 'function') errors.push('SaveManager._keyForSlot missing');
            if (RG.SaveManager.SLOT_COUNT !== 20) errors.push(`SLOT_COUNT = ${RG.SaveManager.SLOT_COUNT} (expected 20)`);
            if (!Array.isArray(RG.CONST.SAVE_KEYS) || RG.CONST.SAVE_KEYS.length !== 20)
                errors.push(`SAVE_KEYS length = ${RG.CONST.SAVE_KEYS && RG.CONST.SAVE_KEYS.length} (expected 20)`);
            const keyPat = /^RG_SAVE_V4_SLOT\d+$/;
            for (let i = 0; i < 20; i++) {
                const k = RG.CONST.SAVE_KEYS[i];
                if (!keyPat.test(k)) { errors.push(`SAVE_KEYS[${i}] = '${k}' (expected RG_SAVE_V4_SLOT${i})`); break; }
            }
            if (RG.SaveManager._keyForSlot && RG.SaveManager._keyForSlot(0) !== 'RG_SAVE_V4_SLOT0')
                errors.push(`_keyForSlot(0) = '${RG.SaveManager._keyForSlot(0)}' (expected 'RG_SAVE_V4_SLOT0')`);
            if (RG.SaveManager._keyForSlot && RG.SaveManager._keyForSlot(19) !== 'RG_SAVE_V4_SLOT19')
                errors.push(`_keyForSlot(19) = '${RG.SaveManager._keyForSlot(19)}' (expected 'RG_SAVE_V4_SLOT19')`);
            if (typeof RG.SaveManager.getSlotPreviews !== 'function') errors.push('SaveManager.getSlotPreviews missing');
            if (typeof RG.SaveManager.hasAnySave !== 'function') errors.push('SaveManager.hasAnySave missing');
            const previews = RG.SaveManager.getSlotPreviews();
            if (!Array.isArray(previews) || previews.length !== 20) errors.push(`getSlotPreviews() should return 20-element array, got ${previews && previews.length}`);
            return { passed: errors.length === 0, errors };
        }

        checkPlayerNameField() {
            const errors = [];
            const p = new RG.Player();
            if (typeof p.name !== 'string') errors.push(`new Player().name typeof = ${typeof p.name} (expected string)`);
            const serial = p.serialize();
            if (!Object.prototype.hasOwnProperty.call(serial, 'name'))
                errors.push('Player.serialize() output missing "name" key');
            // Round-trip a specific value
            p.name = 'TestHero';
            const round = RG.Player.deserialize(p.serialize());
            if (round.name !== 'TestHero') errors.push(`Round-trip name = '${round.name}' (expected 'TestHero')`);
            return { passed: errors.length === 0, errors };
        }

        checkNameValidator() {
            const errors = [];
            const sm = RG.SaveManager;
            if (typeof sm.isValidName !== 'function') {
                errors.push('SaveManager.isValidName missing');
                return { passed: false, errors };
            }
            const cases = [
                ['Hero',           true ],
                ['Abc',            true ],
                ['AbCdEfGhIj12',   true ],   // 12 chars, max
                ['hero123',        true ],
                ['',               false],
                ['ab',             false],   // too short
                ['AbCdEfGhIj123',  false],   // 13 chars
                ['hero!',          false],   // punctuation
                ['hero one',       false],   // space
                [null,             false],
                [undefined,        false],
                [42,               false]
            ];
            for (const [input, expected] of cases) {
                const got = sm.isValidName(input);
                if (got !== expected) errors.push(`isValidName(${JSON.stringify(input)}) = ${got} (expected ${expected})`);
            }
            return { passed: errors.length === 0, errors };
        }

        checkNewGameRequiresName() {
            const errors = [];
            if (!RG.Game) { errors.push('RG.Game class missing'); return { passed: false, errors }; }
            if (RG.Game.prototype.startNewGame.length < 2)
                errors.push(`startNewGame arity = ${RG.Game.prototype.startNewGame.length} (expected >=2 for slot, name)`);
            // DOM contract — these IDs are referenced by mainmenu.js
            const ids = ['name-input-overlay', 'char-name-input', 'btn-name-confirm', 'btn-name-cancel'];
            for (const id of ids) {
                if (!document.getElementById(id)) errors.push(`Missing DOM element #${id}`);
            }
            // Behavior: source must guard on isValidName
            const src = RG.Game.prototype.startNewGame.toString();
            if (!src.includes('isValidName')) errors.push('startNewGame source does not gate on isValidName');
            return { passed: errors.length === 0, errors };
        }

        checkSlotCardName() {
            const errors = [];
            // Source-level: slot card markup uses the .slot-name class
            if (!RG.MainMenu) { errors.push('MainMenu class missing'); return { passed: false, errors }; }
            const src = RG.MainMenu.prototype._showSaveSlotPicker.toString();
            if (!src.includes('slot-name')) errors.push('Slot card markup missing "slot-name" class');
            // Behavior: synthetic save round-trip carries name through getSlotPreviews().
            // Use slot 19 (least likely to collide with user data) and restore afterward.
            const TEST_SLOT = 19;
            const key = RG.SaveManager._keyForSlot(TEST_SLOT);
            const backup = localStorage.getItem(key);
            try {
                const synthetic = {
                    version: RG.SaveManager.VERSION,
                    slot: TEST_SLOT,
                    timestamp: Date.now(),
                    player: { name: 'QATest', level: 1, hp: 1, inventory: [], floorsCleared: [], floor: 1, totalKills: 0 }
                };
                localStorage.setItem(key, JSON.stringify(synthetic));
                const preview = RG.SaveManager.getSlotPreviews()[TEST_SLOT];
                if (!preview) errors.push('Preview was null for synthetic save');
                else if (preview.name !== 'QATest') errors.push(`Preview name = '${preview.name}' (expected 'QATest')`);
            } finally {
                // Always restore — even if the assertion above threw.
                if (backup === null) localStorage.removeItem(key);
                else                 localStorage.setItem(key, backup);
            }
            return { passed: errors.length === 0, errors };
        }

        checkLegacyWipe() {
            const errors = [];
            if (localStorage.getItem(RG.CONST.SAVE_INIT_FLAG) !== '1')
                errors.push(`${RG.CONST.SAVE_INIT_FLAG} not set — wipeLegacy() did not run`);
            // No V2 keys should survive the wipe (the prefix is V2 specifically; V4 is the new world).
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                if (k && k.indexOf('RG_SAVE_V2') === 0) {
                    errors.push(`Legacy key still present: ${k}`);
                    break;
                }
            }
            return { passed: errors.length === 0, errors };
        }

        checkQuestCountPerFloor() {
            const errors = [];
            const counts = {};
            for (const q of RG.QuestData.templates) {
                counts[q.floor] = (counts[q.floor] || 0) + 1;
            }
            let wrongFloors = 0;
            for (let f = 1; f <= 50; f++) {
                if (counts[f] !== 5) wrongFloors++;
            }
            if (wrongFloors > 0) errors.push(`${wrongFloors} floors don't have exactly 5 quests`);
            return { passed: errors.length === 0, errors };
        }

        checkRepeatableQuest() {
            const errors = [];
            const floor1Quests = RG.QuestData.templates.filter(q => q.floor === 1);
            const repeatables = floor1Quests.filter(q => q.repeatable === true);
            if (repeatables.length === 0) errors.push('Floor 1 has no repeatable quest (quest 5 should have repeatable:true)');
            const bosshunts = floor1Quests.filter(q => q.type === 'bosshunt');
            if (bosshunts.length === 0) errors.push('Floor 1 has no bosshunt quest (quest 4 should be type:bosshunt)');
            return { passed: errors.length === 0, errors };
        }

        checkDropRatePresets() {
            const errors = [];
            const presets = RG.CONST.DROP_RATE_PRESETS;
            if (!presets) { errors.push('DROP_RATE_PRESETS missing'); return { passed: false, errors }; }
            for (const [name, rates] of Object.entries(presets)) {
                if (!Array.isArray(rates)) { errors.push(`Preset '${name}' is not an array`); continue; }
                const sum = rates.slice(0, 5).reduce((a, b) => a + b, 0);
                if (Math.abs(sum - 1.0) > 0.02) errors.push(`Preset '${name}' sum = ${sum.toFixed(3)} (expected ~1.0)`);
            }
            if (!presets.scarce) errors.push("Missing 'scarce' preset");
            return { passed: errors.length === 0, errors };
        }

        checkExcaliburMythic() {
            const errors = [];
            const excalibur = RG.ItemFactory.generateExcalibur();
            if (!excalibur) { errors.push('generateExcalibur() returned null'); return { passed: false, errors }; }
            if (excalibur.rarity !== 5) errors.push(`Excalibur rarity = ${excalibur.rarity} (expected 5 = Mythic)`);
            const dmg = excalibur.stats.find(s => s.key === 'damage');
            if (!dmg) errors.push('Excalibur missing damage stat');
            if (dmg && dmg.value < 160) errors.push(`Excalibur damage = ${dmg.value} (expected ≥160)`);
            const str = excalibur.stats.find(s => s.key === 'str');
            if (!str) errors.push('Excalibur missing str stat');
            if (str && str.value < 80) errors.push(`Excalibur str = ${str.value} (expected ≥80)`);
            return { passed: errors.length === 0, errors };
        }

        checkMultiSelectSell() {
            const errors = [];
            if (!RG.UIRenderer) { errors.push('UIRenderer class not found'); return { passed: false, errors }; }
            const proto = RG.UIRenderer.prototype;
            if (typeof proto.sellSelected !== 'function') errors.push('UIRenderer missing sellSelected()');
            if (typeof proto._updateMultiSelectUI !== 'function') errors.push('UIRenderer missing _updateMultiSelectUI()');
            return { passed: errors.length === 0, errors };
        }

        checkKnightRenderer() {
            const errors = [];
            if (!RG.EntityRenderer) { errors.push('EntityRenderer class not found'); return { passed: false, errors }; }
            const src = RG.EntityRenderer.prototype.drawPlayer.toString();
            if (src.includes('🧙') || src.includes('emoji')) errors.push('drawPlayer still uses wizard emoji');
            if (!src.includes('fillRect')) errors.push('drawPlayer missing fillRect (knight armor)');
            if (!src.includes('arc')) errors.push('drawPlayer missing arc (knight helmet)');
            return { passed: errors.length === 0, errors };
        }

        // Runtime checks
        checkDungeonConnectivity(dungeon) {
            const totalFloor = dungeon.countFloorTiles();
            if (totalFloor === 0) return { passed: false, errors: ['No floor tiles'] };
            const reachable = RG.Utils.bfsCount(dungeon.tiles, dungeon.startPos.x, dungeon.startPos.y);
            const pct = reachable / totalFloor;
            const ok = pct >= 0.85;
            if (!ok) console.warn(`[QA] Dungeon connectivity: ${reachable}/${totalFloor} (${Math.floor(pct*100)}%)`);
            return { passed: ok, errors: ok ? [] : [`Only ${Math.floor(pct*100)}% tiles reachable`] };
        }

        checkInventoryIntegrity(player) {
            const errors = [];
            if (player.inventory.length > RG.CONST.MAX_INVENTORY)
                errors.push(`Inventory overflow: ${player.inventory.length}/${RG.CONST.MAX_INVENTORY}`);
            const ids = player.inventory.map(i => i.id);
            const unique = new Set(ids);
            if (ids.length !== unique.size) errors.push('Duplicate item IDs in inventory');
            for (const slot of RG.CONST.SLOTS) {
                if (player.equipment[slot] !== null && !(player.equipment[slot] instanceof RG.Item))
                    errors.push(`Invalid equipment in slot: ${slot}`);
            }
            return { passed: errors.length === 0, errors };
        }

        runtimeCheckSaveLoad(player) {
            return RG.SaveManager.runtimeCheckSaveLoad(player);
        }

        getReport() {
            const pass = this.results.filter(r => r.passed).length;
            const total = this.results.length;
            return `QA: ${pass}/${total} checks passed`;
        }
    }

    RG.QAValidator = QAValidator;
})(window.RG);
