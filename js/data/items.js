(function(RG) {
    RG.ItemData = {
        // Stat value ranges [min, max]; actual value = min + (max-min) * (floor/50)
        // AGI and attackSpeed removed; DEF added
        statRanges: {
            str:    [1, 40],
            def:    [1, 40],
            vit:    [1, 40],
            ene:    [1, 40],
            damage: [2, 80],
            armor:  [2, 60],
            hp:     [10, 200]
        },

        // Name prefixes per rarity (index 5 = Mythic)
        rarityPrefixes: [
            ['Worn', 'Tattered', 'Old', 'Rusty'],             // Normal
            ['Sturdy', 'Iron', 'Steel', 'Solid'],              // Common
            ['Enchanted', 'Mystic', 'Arcane', 'Runic'],        // Magic
            ['Epic', 'Heroic', 'Champion\'s', 'Valiant'],      // Epic
            ['Legendary', 'Immortal', 'Divine', 'Ancient'],    // Legend
            ['Mythic', 'Transcendent', 'Eternal', 'Abyssal']   // Mythic
        ],

        // Name suffixes per slot
        slotNames: {
            helmet:     ['Helm', 'Cap', 'Crown', 'Hood', 'Coif'],
            armor:      ['Chestplate', 'Cuirass', 'Mail', 'Vestment', 'Tunic'],
            gloves:     ['Gauntlets', 'Grips', 'Handguards', 'Gloves', 'Wraps'],
            pants:      ['Leggings', 'Breeches', 'Greaves', 'Pants', 'Cuisses'],
            boots:      ['Boots', 'Sabatons', 'Treads', 'Stompers', 'Greaves'],
            mainWeapon: ['Sword', 'Axe', 'Mace', 'Spear', 'Blade', 'Cleaver'],
            offhand:    ['Dagger', 'Buckler', 'Shield', 'Tome', 'Focus', 'Orb'],
            cloak:      ['Cloak', 'Mantle', 'Cape', 'Shroud', 'Wrap'],
            mount:      ['Warhorse', 'Steed', 'Drake', 'Griffin', 'Destrier'],
            pet:        ['Wolf', 'Imp', 'Familiar', 'Golem', 'Spirit']
        },

        // Stat pools per slot (AGI removed, DEF added; attackSpeed removed from weapons)
        slotStatPools: {
            helmet:     ['str', 'def', 'vit', 'ene'],
            armor:      ['str', 'def', 'vit', 'ene'],
            gloves:     ['str', 'def', 'vit', 'ene'],
            pants:      ['str', 'def', 'vit', 'ene'],
            boots:      ['str', 'def', 'vit', 'ene'],
            mainWeapon: ['damage', 'str', 'ene'],   // no attackSpeed
            offhand:    null,  // determined at generation time (weapon or shield)
            cloak:      ['str', 'def', 'vit', 'ene'],
            mount:      ['def', 'vit', 'str', 'ene'],
            pet:        ['str', 'def', 'vit', 'ene']
        },

        // Off-hand sub-types
        offhandTypes: ['weapon', 'shield'],

        // Excalibur — Mythic rarity (5), doubled stats vs. old Legendary version
        excaliburTemplate: {
            name: 'Excalibur',
            slot: 'mainWeapon',
            rarity: 5, // Mythic
            emoji: '⚡',
            isExcalibur: true,
            stats: [
                { key: 'damage', value: 160 },
                { key: 'str',    value: 80  },
                { key: 'def',    value: 80  },
                { key: 'vit',    value: 80  },
                { key: 'ene',    value: 80  },
                { key: 'armor',  value: 40  }
            ]
        },

        // HP potion heals amount
        hpPotionHeal(level) {
            return Math.floor(50 + level * 5);
        },

        // MP potion restores amount
        mpPotionRestore(level) {
            return Math.floor(30 + level * 3);
        }
    };
})(window.RG);
