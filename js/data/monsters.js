(function(RG) {
    // Monster templates: each defines base stats and scaling.
    // actualStat(level) = base * (1 + (level-1) * growthRate)
    // Stats increased ~15% HP, ~15-20% damage vs. original values.
    RG.MonsterData = {
        templates: [
            {
                // Floor 1-15. At fl5 lv7: HP=253 vs player ~74 dmg → 3.4 hits. Dmg=25 raw → ~18 eff after armor%.
                type: 'goblin', name: 'Goblin', emoji: '👺', color: '#40a040',
                baseHP: 115, baseDamage: 13, baseArmor: 0, baseXP: 8,
                growthHP: 0.20, growthDmg: 0.16, growthArmor: 0.04,
                aggroRange: 7, attackInterval: 1, floorMin: 1, floorMax: 15,
                lootChance: 0.20, potionChance: 0.15
            },
            {
                // Floor 1-20. At fl20 lv31: HP=802 vs ~270 dmg → 3 hits. Dmg=80 raw → ~38 eff.
                type: 'orc', name: 'Orc', emoji: '👹', color: '#608030',
                baseHP: 125, baseDamage: 14, baseArmor: 1, baseXP: 15,
                growthHP: 0.18, growthDmg: 0.16, growthArmor: 0.06,
                aggroRange: 6, attackInterval: 2, floorMin: 1, floorMax: 20,
                lootChance: 0.25, potionChance: 0.12
            },
            {
                // Floor 3-25. At fl25 lv39: HP=941 vs ~335 dmg → 2.8 hits. Dmg=94 raw → ~42 eff.
                type: 'skeleton', name: 'Skeleton', emoji: '💀', color: '#d0d0c0',
                baseHP: 120, baseDamage: 13, baseArmor: 2, baseXP: 12,
                growthHP: 0.18, growthDmg: 0.16, growthArmor: 0.05,
                aggroRange: 8, attackInterval: 1, floorMin: 3, floorMax: 25,
                lootChance: 0.22, potionChance: 0.10
            },
            {
                // Floor 4-22. Slow attacker. At fl22 lv35: HP=854 vs ~296 dmg → 2.9 hits. Dmg=68 raw → ~31 eff.
                type: 'zombie', name: 'Zombie', emoji: '🧟', color: '#60a060',
                baseHP: 120, baseDamage: 12, baseArmor: 0, baseXP: 14,
                growthHP: 0.18, growthDmg: 0.15, growthArmor: 0.03,
                aggroRange: 5, attackInterval: 2, floorMin: 4, floorMax: 22,
                lootChance: 0.18, potionChance: 0.20
            },
            {
                // Floor 8-28. Intentionally very tanky + regen. At fl28 lv45: HP=1074 vs ~374 dmg → 2.9 hits. Dmg=163 raw → ~63 eff (attacks every 2 turns).
                type: 'troll', name: 'Troll', emoji: '👾', color: '#408060',
                baseHP: 150, baseDamage: 20, baseArmor: 2, baseXP: 25,
                growthHP: 0.14, growthDmg: 0.16, growthArmor: 0.07,
                aggroRange: 5, attackInterval: 2, floorMin: 8, floorMax: 28,
                lootChance: 0.30, potionChance: 0.18,
                regen: 2
            },
            {
                // Floor 10-30. At fl30 lv47: HP=1113 vs ~400 dmg → 2.8 hits. Dmg=134 raw → ~53 eff.
                type: 'lizardman', name: 'Lizardman', emoji: '🦎', color: '#40c080',
                baseHP: 120, baseDamage: 17, baseArmor: 3, baseXP: 20,
                growthHP: 0.18, growthDmg: 0.16, growthArmor: 0.07,
                aggroRange: 8, attackInterval: 1, floorMin: 10, floorMax: 30,
                lootChance: 0.24, potionChance: 0.12
            },
            {
                // Floor 12-35. At fl35 lv55: HP=1298 vs ~465 dmg → 2.8 hits. Dmg=150 raw → ~54 eff.
                type: 'harpy', name: 'Harpy', emoji: '🦅', color: '#c0a040',
                baseHP: 110, baseDamage: 14, baseArmor: 1, baseXP: 22,
                growthHP: 0.20, growthDmg: 0.18, growthArmor: 0.03,
                aggroRange: 10, attackInterval: 1, floorMin: 12, floorMax: 35,
                lootChance: 0.22, potionChance: 0.10
            },
            {
                // Floor 15-35. Crits. At fl35 lv55: HP=1298 vs ~465 dmg → 2.8 hits. Dmg=180 raw → ~64 eff.
                type: 'darkelf', name: 'Dark Elf', emoji: '🧝', color: '#8040c0',
                baseHP: 120, baseDamage: 17, baseArmor: 2, baseXP: 28,
                growthHP: 0.18, growthDmg: 0.17, growthArmor: 0.06,
                aggroRange: 9, attackInterval: 1, floorMin: 15, floorMax: 35,
                critBonus: 0.10,
                lootChance: 0.28, potionChance: 0.12
            },
            {
                // Floor 20-40. At fl40 lv59: HP=1484 vs ~530 dmg → 2.8 hits. Dmg=205 raw → ~67 eff.
                type: 'werewolf', name: 'Werewolf', emoji: '🐺', color: '#808080',
                baseHP: 165, baseDamage: 21, baseArmor: 2, baseXP: 35,
                growthHP: 0.14, growthDmg: 0.16, growthArmor: 0.06,
                aggroRange: 8, attackInterval: 1, floorMin: 20, floorMax: 40,
                lootChance: 0.28, potionChance: 0.14
            },
            {
                // Floor 22-42. Lifesteal. At fl42 lv67: HP=1595 vs ~556 dmg → 2.9 hits. Dmg=207 raw → ~67 eff.
                type: 'vampire', name: 'Vampire', emoji: '🧛', color: '#800020',
                baseHP: 145, baseDamage: 18, baseArmor: 3, baseXP: 38,
                growthHP: 0.15, growthDmg: 0.16, growthArmor: 0.07,
                aggroRange: 8, attackInterval: 1, floorMin: 22, floorMax: 42,
                lifeSteal: 0.25,
                lootChance: 0.30, potionChance: 0.15
            },
            {
                // Floor 25-45. Very tanky, slow (interval 3). At fl45 lv73: HP=2360 vs ~595 dmg → 4 hits. Dmg=285 raw → ~87 eff per 3 turns.
                type: 'golem', name: 'Stone Golem', emoji: '🗿', color: '#888880',
                baseHP: 200, baseDamage: 24, baseArmor: 8, baseXP: 50,
                growthHP: 0.15, growthDmg: 0.15, growthArmor: 0.10,
                aggroRange: 5, attackInterval: 3, floorMin: 25, floorMax: 45,
                lootChance: 0.35, potionChance: 0.10
            },
            {
                // Floor 30-48. At fl48 lv76: HP=2012 vs ~634 dmg → 3.2 hits. Dmg=300 raw → ~87 eff per 2 turns.
                type: 'dragonwhelp', name: 'Dragon Whelp', emoji: '🐲', color: '#c04020',
                baseHP: 175, baseDamage: 23, baseArmor: 4, baseXP: 55,
                growthHP: 0.14, growthDmg: 0.17, growthArmor: 0.08,
                aggroRange: 9, attackInterval: 2, floorMin: 30, floorMax: 48,
                lootChance: 0.32, potionChance: 0.12
            },
            {
                // Floor 35-50. At fl50 lv78: HP=1887 vs ~660 dmg → 2.9 hits. Dmg=338 raw → ~93 eff.
                type: 'demonImp', name: 'Demon Imp', emoji: '😈', color: '#c02040',
                baseHP: 160, baseDamage: 24, baseArmor: 3, baseXP: 45,
                growthHP: 0.14, growthDmg: 0.17, growthArmor: 0.07,
                aggroRange: 10, attackInterval: 1, floorMin: 35, floorMax: 50,
                lootChance: 0.28, potionChance: 0.14
            },
            {
                // Floor 38-50. Dodge 18% adds effective HP. At fl50 lv78: HP=1887 → ~2300 eff. Dmg=323 raw → ~89 eff.
                type: 'shadowSpecter', name: 'Shadow Specter', emoji: '👻', color: '#6040a0',
                baseHP: 160, baseDamage: 23, baseArmor: 1, baseXP: 52,
                growthHP: 0.14, growthDmg: 0.17, growthArmor: 0.04,
                aggroRange: 10, attackInterval: 1, floorMin: 38, floorMax: 50,
                dodgeChance: 0.18,
                lootChance: 0.30, potionChance: 0.12
            },
            {
                // Floor 42-50. Magic damage bypasses 50% armor. At fl50 lv78: HP=2363 vs ~660 dmg → 3.6 hits. Dmg ~99 eff (armor halved).
                type: 'lich', name: 'Lich', emoji: '💀', color: '#a040c0',
                baseHP: 200, baseDamage: 16, baseArmor: 5, baseXP: 70,
                growthHP: 0.14, growthDmg: 0.18, growthArmor: 0.09,
                aggroRange: 10, attackInterval: 2, floorMin: 42, floorMax: 50,
                magicDamage: true,
                lootChance: 0.38, potionChance: 0.15
            }
        ],

        getForFloor(floor) {
            return this.templates.filter(t => floor >= t.floorMin && floor <= t.floorMax);
        },

        getByType(type) {
            return this.templates.find(t => t.type === type);
        }
    };
})(window.RG);
