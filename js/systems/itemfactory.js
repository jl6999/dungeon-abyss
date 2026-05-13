(function(RG) {
    RG.ItemFactory = {
        generate(floor, forcedRarity) {
            const rarity = (forcedRarity !== undefined && forcedRarity !== null)
                ? forcedRarity
                : this._rollRarity(floor);
            const slot   = RG.Utils.randomChoice(RG.CONST.SLOTS);
            const stats  = this._rollStats(slot, rarity, floor);
            const name   = this._generateName(slot, rarity);
            const emoji  = RG.CONST.SLOT_EMOJI[slot] || '🎁';
            const offhandType = stats._offhandType || null;
            if (offhandType) delete stats._offhandType;
            return new RG.Item({ name, slot, rarity, stats, emoji, floorFound: floor, offhandType });
        },

        generateForSlot(floor, slot, forcedRarity) {
            const rarity = (forcedRarity !== undefined && forcedRarity !== null)
                ? forcedRarity
                : this._rollRarity(floor);
            const stats  = this._rollStats(slot, rarity, floor);
            const name   = this._generateName(slot, rarity);
            const emoji  = RG.CONST.SLOT_EMOJI[slot] || '🎁';
            const offhandType = stats._offhandType || null;
            if (offhandType) delete stats._offhandType;
            return new RG.Item({ name, slot, rarity, stats, emoji, floorFound: floor, offhandType });
        },

        generateExcalibur() {
            const t = RG.ItemData.excaliburTemplate;
            return new RG.Item({
                name: t.name, slot: t.slot, rarity: t.rarity,
                stats: t.stats.map(s => ({ ...s })),
                emoji: t.emoji, floorFound: 50, isExcalibur: true
            });
        },

        _rollRarity(floor) {
            // Read active preset; default to 'scarce' if none set
            const presetKey = (window.RG?.game?.settings?.dropRatePreset) || 'scarce';
            const preset = RG.CONST.DROP_RATE_PRESETS[presetKey] || RG.CONST.DROP_RATES;
            const rates  = [...preset];

            // Floor-scaling bonus: epic and legend get slightly better on high floors
            const bonus = Math.min(0.05, floor / 500);
            rates[3] += bonus;
            rates[4] += bonus * 0.5;
            rates[0]  = Math.max(0.10, rates[0] - bonus * 1.5);

            // Mythic: 0.002% only on floor 40+
            if (floor >= 40) {
                const mythicRate = 0.00002;
                rates[5] = mythicRate;
                rates[0] = Math.max(0.08, rates[0] - mythicRate);
            }

            return RG.Utils.weightedRandom([0, 1, 2, 3, 4, 5], rates);
        },

        _rollStats(slot, rarity, floor) {
            const ranges   = RG.ItemData.statRanges;
            const floorPct = Math.min(1, floor / 50);

            // --- Mythic: 6 stats all at maximum value ---
            if (rarity === 5) {
                return this._rollMythicStats(slot, ranges);
            }

            const count = RG.CONST.RARITY_STAT_COUNTS[rarity] || 1;
            const stats = [];

            if (slot === 'mainWeapon') {
                // Weapons roll damage + primary stats (no attackSpeed)
                const pool = RG.ItemData.slotStatPools.mainWeapon; // ['damage','str','ene']
                const r = ranges.damage;
                const dmgVal = Math.floor(r[0] + (r[1] - r[0]) * floorPct * (0.7 + Math.random() * 0.6));
                stats.push({ key: 'damage', value: Math.max(2, dmgVal) });
                for (let i = 1; i < count; i++) {
                    const key = RG.Utils.randomChoice(['str', 'ene']);
                    const sr  = ranges[key] || [1, 40];
                    stats.push({ key, value: Math.max(1, Math.floor(sr[0] + (sr[1] - sr[0]) * floorPct * (0.5 + Math.random() * 0.8))) });
                }
                return stats;
            }

            if (slot === 'offhand') {
                const subType = Math.random() < 0.5 ? 'weapon' : 'shield';
                const keys = subType === 'weapon' ? ['damage', 'str'] : ['armor', 'hp'];
                for (const key of keys) {
                    const r   = ranges[key] || [1, 40];
                    const val = Math.floor(r[0] + (r[1] - r[0]) * floorPct * (0.5 + Math.random() * 0.8));
                    stats.push({ key, value: Math.max(r[0], val) });
                }
                stats._offhandType = subType;
                return stats;
            }

            // General armor slots
            const pool = RG.ItemData.slotStatPools[slot] || ['str', 'def', 'vit', 'ene'];
            for (let i = 0; i < count; i++) {
                const key = RG.Utils.randomChoice(pool);
                const r   = ranges[key] || [1, 40];
                const val = Math.floor(r[0] + (r[1] - r[0]) * floorPct * (0.5 + Math.random() * 0.8));
                stats.push({ key, value: Math.max(1, val) });
            }
            return stats;
        },

        _rollMythicStats(slot, ranges) {
            const stats = [];

            if (slot === 'mainWeapon' || slot === 'offhand') {
                // Mythic weapons: damage + all primary stats at max
                stats.push({ key: 'damage', value: ranges.damage[1] });
                stats.push({ key: 'armor',  value: ranges.armor[1]  });
                stats.push({ key: 'str',    value: ranges.str[1]    });
                stats.push({ key: 'def',    value: ranges.def[1]    });
                stats.push({ key: 'vit',    value: ranges.vit[1]    });
                stats.push({ key: 'ene',    value: ranges.ene[1]    });
                if (slot === 'offhand') stats._offhandType = 'weapon';
                return stats;
            }

            // Armor slots: 6 stats, all max value
            const pool = RG.ItemData.slotStatPools[slot] || ['str', 'def', 'vit', 'ene'];
            const allKeys = ['str', 'def', 'vit', 'ene', 'armor', 'hp'];
            const chosen = [];
            // Pick 4 from slot pool, then fill remaining with allKeys
            for (const key of pool) {
                if (chosen.length < 4) chosen.push(key);
            }
            for (const key of allKeys) {
                if (chosen.length >= 6) break;
                if (!chosen.includes(key)) chosen.push(key);
            }
            for (const key of chosen.slice(0, 6)) {
                const r = ranges[key] || [1, 40];
                stats.push({ key, value: r[1] });
            }
            return stats;
        },

        _generateName(slot, rarity) {
            const prefixArr = RG.ItemData.rarityPrefixes[rarity] || ['Normal'];
            const prefix    = RG.Utils.randomChoice(prefixArr);
            const suffix    = RG.Utils.randomChoice(RG.ItemData.slotNames[slot] || ['Item']);
            return `${prefix} ${suffix}`;
        }
    };
})(window.RG);
