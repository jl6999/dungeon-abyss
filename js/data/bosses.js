(function(RG) {
    RG.BossData = {
        bosses: [
            {
                floor: 10,
                type: 'goblinKing', name: 'Goblin King', emoji: '👑', color: '#40c040',
                baseHP: 1500, baseDamage: 45, baseArmor: 8, xpReward: 500,
                phases: [
                    {
                        threshold: 1.0,  // 100% - phase 1
                        name: 'Phase 1 — The King\'s Wrath',
                        description: 'The Goblin King attacks with ferocity!',
                        damageMultiplier: 1.0,
                        armorMultiplier: 1.0,
                        speedMultiplier: 1.0,
                        specialAttack: null
                    },
                    {
                        threshold: 0.66,  // below 66%
                        name: 'Phase 2 — Rally the Horde',
                        description: 'The Goblin King summons his warriors!',
                        damageMultiplier: 1.3,
                        armorMultiplier: 1.0,
                        speedMultiplier: 1.2,
                        specialAttack: 'summonMinions'  // spawns 2 goblins
                    },
                    {
                        threshold: 0.33,  // below 33%
                        name: 'Phase 3 — Desperate Rage',
                        description: 'Cornered and furious, the King unleashes everything!',
                        damageMultiplier: 1.8,
                        armorMultiplier: 0.8,
                        speedMultiplier: 1.5,
                        specialAttack: 'berserkerRage'
                    }
                ],
                lootChance: 0.8,
                guaranteedRarity: RG.CONST ? RG.CONST.RARITY.EPIC : 3
            },
            {
                floor: 20,
                type: 'stoneGolem', name: 'Stone Golem', emoji: '🗿', color: '#888888',
                baseHP: 3200, baseDamage: 65, baseArmor: 20, xpReward: 1200,
                phases: [
                    {
                        threshold: 1.0,
                        name: 'Phase 1 — Immovable Object',
                        description: 'The Golem attacks with crushing blows.',
                        damageMultiplier: 1.0,
                        armorMultiplier: 1.0,
                        speedMultiplier: 1.0,
                        specialAttack: null
                    },
                    {
                        threshold: 0.66,
                        name: 'Phase 2 — Stone Skin',
                        description: 'The Golem hardens its exterior!',
                        damageMultiplier: 1.2,
                        armorMultiplier: 1.8,
                        speedMultiplier: 0.8,
                        specialAttack: 'stoneSkin'
                    },
                    {
                        threshold: 0.33,
                        name: 'Phase 3 — Unstoppable Force',
                        description: 'The Golem shatters its own armor for raw power!',
                        damageMultiplier: 2.2,
                        armorMultiplier: 0.5,
                        speedMultiplier: 1.3,
                        specialAttack: 'groundSmash'
                    }
                ],
                lootChance: 0.85,
                guaranteedRarity: 3
            },
            {
                floor: 30,
                type: 'shadowWraith', name: 'Shadow Wraith', emoji: '👻', color: '#8040c0',
                baseHP: 4500, baseDamage: 85, baseArmor: 12, xpReward: 2500,
                phases: [
                    {
                        threshold: 1.0,
                        name: 'Phase 1 — Creature of Darkness',
                        description: 'The Wraith phases through darkness.',
                        damageMultiplier: 1.0,
                        armorMultiplier: 1.0,
                        speedMultiplier: 1.0,
                        dodgeChance: 0.10,
                        specialAttack: null
                    },
                    {
                        threshold: 0.66,
                        name: 'Phase 2 — Intangible Form',
                        description: 'The Wraith becomes partially intangible!',
                        damageMultiplier: 1.4,
                        armorMultiplier: 1.0,
                        speedMultiplier: 1.3,
                        dodgeChance: 0.25,
                        specialAttack: 'shadowStep'
                    },
                    {
                        threshold: 0.33,
                        name: 'Phase 3 — Soul Drain',
                        description: 'The Wraith begins draining your very soul!',
                        damageMultiplier: 1.8,
                        armorMultiplier: 1.0,
                        speedMultiplier: 1.5,
                        dodgeChance: 0.30,
                        lifeSteal: 0.30,
                        specialAttack: 'soulDrain'
                    }
                ],
                lootChance: 0.90,
                guaranteedRarity: 3
            },
            {
                floor: 40,
                type: 'dragonWarlord', name: 'Dragon Warlord', emoji: '🐉', color: '#c04020',
                baseHP: 5500, baseDamage: 110, baseArmor: 25, xpReward: 5000,
                phases: [
                    {
                        threshold: 1.0,
                        name: 'Phase 1 — Draconic Warrior',
                        description: 'The Dragon Warlord strikes with ancient power.',
                        damageMultiplier: 1.0,
                        armorMultiplier: 1.0,
                        speedMultiplier: 1.0,
                        specialAttack: null
                    },
                    {
                        threshold: 0.66,
                        name: 'Phase 2 — Dragon\'s Breath',
                        description: 'The Dragon breathes scorching fire!',
                        damageMultiplier: 1.5,
                        armorMultiplier: 1.2,
                        speedMultiplier: 1.1,
                        aoeDamagePerTurn: 10,
                        specialAttack: 'fireBreath'
                    },
                    {
                        threshold: 0.33,
                        name: 'Phase 3 — Enraged Dragon',
                        description: 'The Dragon Warlord goes into a frenzy!',
                        damageMultiplier: 2.5,
                        armorMultiplier: 0.7,
                        speedMultiplier: 1.8,
                        aoeDamagePerTurn: 20,
                        specialAttack: 'dragonFury'
                    }
                ],
                lootChance: 0.95,
                guaranteedRarity: 4  // Legend guaranteed
            },
            {
                floor: 50,
                type: 'demonOverlord', name: 'Demon Overlord', emoji: '😈', color: '#c00020',
                baseHP: 6500, baseDamage: 140, baseArmor: 35, xpReward: 15000,
                phases: [
                    {
                        threshold: 1.0,
                        name: 'Phase 1 — Lord of the Abyss',
                        description: 'The Demon Overlord commands absolute power.',
                        damageMultiplier: 1.0,
                        armorMultiplier: 1.0,
                        speedMultiplier: 1.0,
                        specialAttack: null
                    },
                    {
                        threshold: 0.66,
                        name: 'Phase 2 — Demon Army',
                        description: 'The Overlord summons his demon forces!',
                        damageMultiplier: 1.6,
                        armorMultiplier: 1.3,
                        speedMultiplier: 1.2,
                        specialAttack: 'summonDemons'
                    },
                    {
                        threshold: 0.33,
                        name: 'Phase 3 — True Demon Form',
                        description: 'The Overlord reveals his TRUE form! All stats massively boosted!',
                        damageMultiplier: 2.8,
                        armorMultiplier: 1.5,
                        speedMultiplier: 1.6,
                        aoeDamagePerTurn: 15,
                        specialAttack: 'apocalypse'
                    }
                ],
                lootChance: 1.0,  // Always drops loot
                guaranteedRarity: 4  // Legend guaranteed
            }
        ],

        getByFloor(floor) {
            return this.bosses.find(b => b.floor === floor) || null;
        }
    };
})(window.RG);
