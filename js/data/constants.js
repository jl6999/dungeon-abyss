(function(RG) {
    RG.CONST = {
        TILE_SIZE: 32,
        CANVAS_COLS: 25,
        CANVAS_ROWS: 19,
        DUNGEON_W: 80,
        DUNGEON_H: 60,
        TOTAL_FLOORS: 50,
        BOSS_FLOORS: new Set([10, 20, 30, 40, 50]),
        MAX_LEVEL: 80,
        ROOMS_MIN: 8,
        ROOMS_MAX: 15,
        STAT_POINTS_PER_LEVEL: 3,
        MAX_INVENTORY: 40,

        // Tile types
        TILE: { WALL: 0, FLOOR: 1, DOOR: 2, STAIRS: 3, CHEST: 4 },

        // Rarity (0=Normal … 5=Mythic)
        RARITY: { NORMAL: 0, COMMON: 1, MAGIC: 2, EPIC: 3, LEGEND: 4, MYTHIC: 5 },
        RARITY_NAMES:       ['Normal', 'Common', 'Magic', 'Epic', 'Legend', 'Mythic'],
        RARITY_COLORS:      ['#aaaaaa', '#ffffff', '#4499ff', '#aa44ff', '#ffaa00', '#ff2288'],
        RARITY_STAT_COUNTS: [1, 2, 3, 4, 6, 6],

        // Base drop rates [Normal, Common, Magic, Epic, Legend, Mythic]
        // Mythic (index 5) is always 0 here — floor-gated at runtime in ItemFactory
        DROP_RATES: [0.52, 0.30, 0.12, 0.05, 0.008, 0.0],

        // Named presets players can switch between (shown in Stats panel)
        DROP_RATE_PRESETS: {
            standard: [0.40, 0.30, 0.20, 0.08, 0.020, 0.0],
            balanced: [0.45, 0.32, 0.16, 0.06, 0.010, 0.0],
            scarce:   [0.52, 0.30, 0.12, 0.05, 0.008, 0.0]
        },

        // Stat keys (AGI removed; DEF added after STR)
        STAT_KEYS: ['str', 'def', 'vit', 'ene'],

        // Equipment slots
        SLOTS: ['helmet', 'armor', 'gloves', 'pants', 'boots', 'mainWeapon', 'offhand', 'cloak', 'mount', 'pet'],
        SLOT_LABELS: {
            helmet: 'Helmet', armor: 'Armor', gloves: 'Gloves', pants: 'Pants',
            boots: 'Boots', mainWeapon: 'Main Weapon', offhand: 'Off-hand',
            cloak: 'Cloak', mount: 'Mount', pet: 'Pet'
        },
        SLOT_EMOJI: {
            helmet: '⛑️', armor: '🛡️', gloves: '🧤', pants: '👖',
            boots: '👢', mainWeapon: '⚔️', offhand: '🗡️',
            cloak: '🧣', mount: '🐴', pet: '🐺'
        },

        // Stat formulas (effects per allocated point)
        // AGI removed. DEF gives +2 armor and +0.4% block chance per point (capped at 40%).
        STAT_FORMULA: {
            str: { baseDamage: 2 },
            def: { armor: 2, blockChance: 0.004 },
            vit: { maxHP: 15, hpRegen: 0.05 },
            ene: { skillDamagePct: 0.015, maxMP: 8 }
        },

        // Base player stats at level 1 (attackSpeed / moveSpeed removed)
        BASE_STATS: { hp: 100, mp: 50, damage: 5, armor: 0, blockChance: 0 },

        // Skills
        SKILL_IDS: ['powerStrike', 'evasionRoll', 'heal', 'arcaneBlast'],
        SKILL_UNLOCK_LEVELS: { powerStrike: 1, evasionRoll: 10, heal: 20, arcaneBlast: 35 },

        // Monster level bands per floor group (index = Math.floor((floor-1)/10))
        MONSTER_LEVEL_BANDS: [
            [1, 16], [17, 32], [33, 48], [49, 64], [65, 80]
        ],

        // HP/MP potion drop rates per floor
        HP_POTION_CHANCE: 0.30,
        MP_POTION_CHANCE: 0.15,

        // XP for next level: floor(100 * level^1.4)
        xpForLevel(level) {
            return Math.floor(100 * Math.pow(level, 1.4));
        },

        // Monster level from floor
        monsterLevelFromFloor(floor) {
            const band = Math.min(4, Math.floor((floor - 1) / 10));
            const [min, max] = this.MONSTER_LEVEL_BANDS[band];
            const progress = ((floor - 1) % 10) / 10;
            return Math.min(80, Math.floor(min + (max - min) * progress + Math.random() * 3));
        },

        // Boss level from floor
        bossLevelFromFloor(floor) {
            return Math.min(80, Math.floor(floor * 1.5 + 5));
        },

        // Save keys — 20 slots (V4 schema, named characters).
        // Legacy V2 prefix kept here only so wipeLegacy() can find and purge old keys.
        SAVE_KEY:         'RG_SAVE_V2',
        SAVE_KEY_PREFIX:  'RG_SAVE_V4_SLOT',
        SAVE_INIT_FLAG:   'RG_SAVE_V4_INIT',
        SAVE_KEYS: Array.from({ length: 20 }, (_, i) => 'RG_SAVE_V4_SLOT' + i),

        // Combat log max lines
        LOG_MAX: 80,

        // FOV radius
        FOV_RADIUS: 8,

        // Number of monsters per floor (scales with floor)
        monstersPerFloor(floor) {
            return Math.floor(4 + floor * 0.4);
        },

        // Gold drops from monsters
        goldDrop(monsterLevel, floor) {
            return Math.max(1, Math.floor((monsterLevel * 0.4 + floor * 0.5) * (0.4 + Math.random() * 0.8)));
        },

        // Item sell value by rarity (base), scaled by floor; index 5 = Mythic
        ITEM_SELL_BASE: [5, 15, 40, 120, 400, 2000],
        itemSellValue(rarity, floorFound) {
            const base = this.ITEM_SELL_BASE[rarity] || 5;
            return Math.floor(base * (1 + (floorFound || 1) / 25));
        },

        // Shop items (agi_tonic replaced with def_tonic)
        SHOP_ITEMS: [
            { id: 'hp_small',   name: 'HP Potion',       emoji: '🧪', desc: 'Restores 30% max HP',            type: 'hpPotion',  amount: 0.30, basePrice: 20, pricePerFloor: 2 },
            { id: 'hp_large',   name: 'HP Elixir',        emoji: '💊', desc: 'Restores 80% max HP',            type: 'hpElixir',  amount: 0.80, basePrice: 60, pricePerFloor: 6 },
            { id: 'mp_potion',  name: 'MP Potion',        emoji: '💧', desc: 'Restores 35% max MP',            type: 'mpPotion',  amount: 0.35, basePrice: 15, pricePerFloor: 2 },
            { id: 'str_elixir', name: 'Strength Elixir',  emoji: '💪', desc: '+12 Damage for 20 turns',        type: 'buff', buffType: 'damage',        buffValue: 12,   buffTurns: 20, basePrice: 80, pricePerFloor: 5 },
            { id: 'def_tonic',  name: 'Defense Tonic',    emoji: '🛡️', desc: '+10 Armor for 20 turns',         type: 'buff', buffType: 'armor',         buffValue: 10,   buffTurns: 20, basePrice: 70, pricePerFloor: 4 },
            { id: 'vit_brew',   name: 'Vitality Brew',    emoji: '❤️', desc: '+40 Max HP for 20 turns',        type: 'buff', buffType: 'maxHP',         buffValue: 40,   buffTurns: 20, basePrice: 60, pricePerFloor: 3 },
            { id: 'ene_tonic',  name: 'Energy Tonic',     emoji: '✨', desc: '+12% Skill DMG for 20 turns',   type: 'buff', buffType: 'skillDamagePct', buffValue: 0.12, buffTurns: 20, basePrice: 65, pricePerFloor: 3 }
        ],
        shopItemPrice(shopItem, floor) {
            return Math.floor(shopItem.basePrice + shopItem.pricePerFloor * floor);
        }
    };
})(window.RG);
