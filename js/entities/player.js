(function(RG) {
    class Player {
        constructor() {
            this.x = 0; this.y = 0;
            // Character name — set by Game.startNewGame after validation.
            // Empty default means "uninitialized"; a started game always has a non-empty name.
            this.name        = '';
            this.level       = 1;
            this.xp          = 0;
            this.xpNext      = RG.CONST.xpForLevel(1);
            this.statPoints  = 0;

            // Allocated stat points — AGI removed, DEF added after STR
            this.allocated = { str: 0, def: 0, vit: 0, ene: 0 };

            // Derived stats (populated by recalculate())
            this.maxHP = 100; this.hp = 100;
            this.maxMP = 50;  this.mp = 50;
            this.damage      = 5;
            this.armor       = 0;
            this.blockChance = 0;   // 0-0.40 (capped at 40%)
            this.hpRegen     = 0;
            this.skillDamageMult = 1.0;

            // Equipment: slot -> Item | null
            this.equipment = {};
            for (const s of RG.CONST.SLOTS) this.equipment[s] = null;

            // Bag
            this.inventory = [];

            // Potions
            this.potions = { hp: 3, mp: 1, hpElixir: 0 };

            // Skills
            this.skills = ['powerStrike'];
            this.skillCooldowns = {};

            // Skill evasion buff
            this.evasionTurns = 0;

            // Tracking stats
            this.floor            = 1;
            this.floorsCleared    = [];
            this.turnCount        = 0;
            this.totalKills       = 0;
            this.totalDamageDealt = 0;
            this.totalItemsCollected = 0;
            this.deathCount       = 0;
            this.potionsUsed      = 0;
            this.skillsUsed       = 0;
            this.totalQuestsDone  = 0;
            this.chestsOpened     = 0;
            // rarityCount now includes index 5 (Mythic)
            this.rarityCount      = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
            this.survivedLowHP    = false;
            this.noDeathStreak    = 0;
            this._diedThisFloor   = false;

            this._regenAccum = 0;

            this.gold  = 0;
            this.buffs = [];

            this.recalculate();
        }

        recalculate() {
            const B = RG.CONST.BASE_STATS;
            const F = RG.CONST.STAT_FORMULA;
            const A = this.allocated;

            let dmg         = B.damage;
            let armor       = B.armor;
            let blockChance = 0;
            let maxHP       = B.hp;
            let maxMP       = B.mp;
            let hpRegen     = 0;
            let skillMult   = 1.0;

            // STR: +damage only (armor moved to DEF)
            dmg += A.str * F.str.baseDamage;

            // DEF: +armor and +blockChance
            armor       += A.def * F.def.armor;
            blockChance += A.def * F.def.blockChance;

            // VIT: +maxHP, +hpRegen
            maxHP   += A.vit * F.vit.maxHP;
            hpRegen += A.vit * F.vit.hpRegen;

            // ENE: +maxMP, +skillDamageMult
            maxMP     += A.ene * F.ene.maxMP;
            skillMult += A.ene * F.ene.skillDamagePct;

            // Sum equipment stats
            for (const slot of RG.CONST.SLOTS) {
                const item = this.equipment[slot];
                if (!item) continue;
                const sm = item.getStatMap();

                if (sm.str)    { dmg += sm.str * F.str.baseDamage; }
                // Legacy save: items with 'agi' stat treat it as 'def' (armor only)
                if (sm.agi)    { armor += sm.agi * F.def.armor; }
                if (sm.def)    { armor += sm.def * F.def.armor; blockChance += sm.def * F.def.blockChance; }
                if (sm.vit)    { maxHP += sm.vit * F.vit.maxHP; hpRegen += sm.vit * F.vit.hpRegen; }
                if (sm.ene)    { maxMP += sm.ene * F.ene.maxMP; skillMult += sm.ene * F.ene.skillDamagePct; }
                if (sm.damage) { dmg += sm.damage; }
                if (sm.armor)  { armor += sm.armor; }
                if (sm.hp)     { maxHP += sm.hp; }
                // attackSpeed on old items is silently ignored (stat removed)
            }

            // Apply active buffs
            for (const buff of this.buffs) {
                if (buff.type === 'damage')         dmg       += buff.value;
                if (buff.type === 'armor')           armor     += buff.value;
                if (buff.type === 'maxHP')           maxHP     += buff.value;
                if (buff.type === 'skillDamagePct')  skillMult += buff.value;
            }

            this.damage          = Math.max(1, Math.floor(dmg));
            this.armor           = Math.max(0, Math.floor(armor));
            this.blockChance     = Math.min(0.40, blockChance);
            this.maxHP           = Math.floor(maxHP);
            this.maxMP           = Math.floor(maxMP);
            this.hpRegen         = hpRegen;
            this.skillDamageMult = skillMult;

            // Clamp current HP/MP
            this.hp = Math.min(this.hp, this.maxHP);
            this.mp = Math.min(this.mp, this.maxMP);
        }

        allocateStat(statKey) {
            if (this.statPoints <= 0) return false;
            if (!this.allocated.hasOwnProperty(statKey)) return false;
            this.statPoints--;
            this.allocated[statKey]++;
            this.recalculate();
            RG.EventBus.emit('player:statsChanged', { player: this });
            return true;
        }

        equip(item) {
            if (!item || !item.slot) return false;
            const slot = item.slot;
            const displaced = this.equipment[slot];
            if (displaced) {
                if (this.inventory.length >= RG.CONST.MAX_INVENTORY) return false;
                this.inventory.push(displaced);
            }
            const idx = this.inventory.indexOf(item);
            if (idx !== -1) this.inventory.splice(idx, 1);
            this.equipment[slot] = item;
            this.recalculate();
            RG.EventBus.emit('player:equipped', { item, slot });
            return true;
        }

        unequip(slot) {
            const item = this.equipment[slot];
            if (!item) return false;
            if (this.inventory.length >= RG.CONST.MAX_INVENTORY) return false;
            this.equipment[slot] = null;
            this.inventory.push(item);
            this.recalculate();
            RG.EventBus.emit('player:unequipped', { item, slot });
            return true;
        }

        addToInventory(item) {
            if (this.inventory.length >= RG.CONST.MAX_INVENTORY) return false;
            this.inventory.push(item);
            this.totalItemsCollected++;
            this.rarityCount[item.rarity] = (this.rarityCount[item.rarity] || 0) + 1;
            return true;
        }

        gainXP(amount) {
            if (this.level >= RG.CONST.MAX_LEVEL) return;
            this.xp += amount;
            while (this.xp >= this.xpNext && this.level < RG.CONST.MAX_LEVEL) {
                this._levelUp();
            }
        }

        _levelUp() {
            this.xp -= this.xpNext;
            this.level = Math.min(RG.CONST.MAX_LEVEL, this.level + 1);
            this.statPoints += RG.CONST.STAT_POINTS_PER_LEVEL;
            this.xpNext = RG.CONST.xpForLevel(this.level);
            this.hp = this.maxHP;
            this.mp = this.maxMP;

            for (const [skillId, unlockLevel] of Object.entries(RG.CONST.SKILL_UNLOCK_LEVELS)) {
                if (this.level >= unlockLevel && !this.skills.includes(skillId)) {
                    this.skills.push(skillId);
                    RG.EventBus.emit('skill:unlocked', { skillId });
                }
            }
            this.recalculate();
            RG.EventBus.emit('player:levelUp', { level: this.level, player: this });
        }

        useHPPotion() {
            if (this.potions.hp <= 0) return false;
            const heal = RG.ItemData.hpPotionHeal(this.level);
            const before = this.hp;
            this.hp = Math.min(this.maxHP, this.hp + heal);
            const actual = this.hp - before;
            this.potions.hp--;
            this.potionsUsed++;
            RG.EventBus.emit('player:healed', { amount: actual });
            RG.EventBus.emit('combat:skill', { skill: 'HP Potion', effect: 'heal', amount: actual });
            return actual;
        }

        useHPElixir() {
            if (this.potions.hpElixir <= 0) return false;
            const heal = Math.floor(this.maxHP * 0.80);
            const before = this.hp;
            this.hp = Math.min(this.maxHP, this.hp + heal);
            const actual = this.hp - before;
            this.potions.hpElixir--;
            this.potionsUsed++;
            RG.EventBus.emit('player:healed', { amount: actual });
            RG.EventBus.emit('combat:skill', { skill: 'HP Elixir', effect: 'heal', amount: actual });
            return actual;
        }

        useMPPotion() {
            if (this.potions.mp <= 0) return false;
            const restore = RG.ItemData.mpPotionRestore(this.level);
            const before = this.mp;
            this.mp = Math.min(this.maxMP, this.mp + restore);
            const actual = this.mp - before;
            this.potions.mp--;
            this.potionsUsed++;
            RG.EventBus.emit('player:mpRestored', { amount: actual });
            return actual;
        }

        tick(dt) {
            if (this.hpRegen > 0 && this.hp < this.maxHP) {
                this._regenAccum += this.hpRegen * dt;
                if (this._regenAccum >= 1) {
                    const regen = Math.floor(this._regenAccum);
                    this._regenAccum -= regen;
                    this.hp = Math.min(this.maxHP, this.hp + regen);
                }
            }
            if (!this.survivedLowHP && this.hp > 0 && this.hp / this.maxHP <= 0.10) {
                this.survivedLowHP = true;
            }
        }

        applyBuff(type, value, turns) {
            const existing = this.buffs.find(b => b.type === type && b.value === value);
            if (existing) {
                existing.turnsLeft += turns;
            } else {
                this.buffs.push({ id: RG.Utils.uid(), type, value, turnsLeft: turns });
            }
            this.recalculate();
        }

        tickBuffs() {
            const before = this.buffs.length;
            this.buffs = this.buffs.filter(b => { b.turnsLeft--; return b.turnsLeft > 0; });
            if (this.buffs.length !== before) this.recalculate();
        }

        tickCooldowns() {
            for (const id of Object.keys(this.skillCooldowns)) {
                if (this.skillCooldowns[id] > 0) this.skillCooldowns[id]--;
            }
            if (this.evasionTurns > 0) this.evasionTurns--;
        }

        onFloorClear(floor) {
            if (!this.floorsCleared.includes(floor)) {
                this.floorsCleared.push(floor);
            }
            if (!this._diedThisFloor) {
                this.noDeathStreak++;
            } else {
                this.noDeathStreak = 0;
            }
            this._diedThisFloor = false;
        }

        onDeath() {
            this.deathCount++;
            this._diedThisFloor = true;
            this.noDeathStreak = 0;
        }

        serialize() {
            return {
                x: this.x, y: this.y,
                name: this.name,
                level: this.level, xp: this.xp, xpNext: this.xpNext,
                statPoints: this.statPoints,
                allocated: { ...this.allocated },
                hp: this.hp, mp: this.mp,
                maxHP: this.maxHP, maxMP: this.maxMP,
                equipment: Object.fromEntries(
                    Object.entries(this.equipment).map(([k, v]) => [k, v ? v.serialize() : null])
                ),
                inventory: this.inventory.map(i => i.serialize()),
                potions: { ...this.potions },
                skills: [...this.skills],
                skillCooldowns: { ...this.skillCooldowns },
                evasionTurns: this.evasionTurns,
                floor: this.floor,
                floorsCleared: [...this.floorsCleared],
                turnCount: this.turnCount,
                totalKills: this.totalKills,
                totalDamageDealt: this.totalDamageDealt,
                totalItemsCollected: this.totalItemsCollected,
                deathCount: this.deathCount,
                potionsUsed: this.potionsUsed,
                skillsUsed: this.skillsUsed,
                totalQuestsDone: this.totalQuestsDone,
                chestsOpened: this.chestsOpened,
                rarityCount: { ...this.rarityCount },
                survivedLowHP: this.survivedLowHP,
                noDeathStreak: this.noDeathStreak,
                gold: this.gold,
                buffs: this.buffs.map(b => ({ ...b }))
            };
        }

        static deserialize(data) {
            const p = new Player();

            // --- Legacy save migration: map old AGI to DEF ---
            if (data.allocated) {
                if (data.allocated.agi !== undefined && data.allocated.def === undefined) {
                    data.allocated.def = data.allocated.agi;
                }
                delete data.allocated.agi;
            }

            Object.assign(p, {
                x: data.x || 0, y: data.y || 0,
                // Name fallback defends against legacy/corrupt data; normal saves always include it.
                name: (typeof data.name === 'string' && data.name) ? data.name : 'Hero',
                level: data.level, xp: data.xp, xpNext: data.xpNext,
                statPoints: data.statPoints,
                allocated: { str: 0, def: 0, vit: 0, ene: 0, ...(data.allocated || {}) },
                hp: data.hp, mp: data.mp,
                potions: { hp: 0, mp: 0, hpElixir: 0, ...(data.potions || {}) },
                skills: [...(data.skills || ['powerStrike'])],
                skillCooldowns: { ...(data.skillCooldowns || {}) },
                evasionTurns: data.evasionTurns || 0,
                floor: data.floor || 1,
                floorsCleared: [...(data.floorsCleared || [])],
                turnCount: data.turnCount || 0,
                totalKills: data.totalKills || 0,
                totalDamageDealt: data.totalDamageDealt || 0,
                totalItemsCollected: data.totalItemsCollected || 0,
                deathCount: data.deathCount || 0,
                potionsUsed: data.potionsUsed || 0,
                skillsUsed: data.skillsUsed || 0,
                totalQuestsDone: data.totalQuestsDone || 0,
                chestsOpened: data.chestsOpened || 0,
                rarityCount: { 0:0,1:0,2:0,3:0,4:0,5:0, ...(data.rarityCount || {}) },
                survivedLowHP: data.survivedLowHP || false,
                noDeathStreak: data.noDeathStreak || 0,
                gold: data.gold || 0,
                buffs: (data.buffs || []).map(b => ({ ...b }))
            });

            for (const slot of RG.CONST.SLOTS) {
                const raw = data.equipment[slot];
                p.equipment[slot] = raw ? RG.Item.deserialize(raw) : null;
            }
            p.inventory = (data.inventory || []).map(raw => RG.Item.deserialize(raw));
            p.recalculate();
            return p;
        }
    }

    RG.Player = Player;
})(window.RG);
