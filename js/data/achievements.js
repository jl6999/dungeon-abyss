(function(RG) {
    RG.AchievementData = {
        list: [
            // === KILL MILESTONES ===
            { id: 'kills_1',    name: 'First Blood',     icon: '🩸', desc: 'Kill your first monster.',        cat: 'kills',    condition: (p) => p.totalKills >= 1,    rewardXP: 50 },
            { id: 'kills_10',   name: 'Monster Hunter',  icon: '🗡️', desc: 'Kill 10 monsters.',               cat: 'kills',    condition: (p) => p.totalKills >= 10,   rewardXP: 100 },
            { id: 'kills_50',   name: 'Slayer',          icon: '⚔️', desc: 'Kill 50 monsters.',               cat: 'kills',    condition: (p) => p.totalKills >= 50,   rewardXP: 250 },
            { id: 'kills_100',  name: 'Centennial Kill', icon: '💀', desc: 'Kill 100 monsters.',              cat: 'kills',    condition: (p) => p.totalKills >= 100,  rewardXP: 500 },
            { id: 'kills_250',  name: 'Executioner',     icon: '🔪', desc: 'Kill 250 monsters.',              cat: 'kills',    condition: (p) => p.totalKills >= 250,  rewardXP: 800 },
            { id: 'kills_500',  name: 'Reaper',          icon: '☠️', desc: 'Kill 500 monsters.',              cat: 'kills',    condition: (p) => p.totalKills >= 500,  rewardXP: 1500 },
            { id: 'kills_1000', name: 'Thousand Deaths', icon: '💀', desc: 'Kill 1,000 monsters.',            cat: 'kills',    condition: (p) => p.totalKills >= 1000, rewardXP: 3000 },
            { id: 'kills_5000', name: 'Legendary Slayer',icon: '⚡', desc: 'Kill 5,000 monsters.',            cat: 'kills',    condition: (p) => p.totalKills >= 5000, rewardXP: 8000 },

            // === LEVEL MILESTONES ===
            { id: 'level_5',    name: 'Novice',          icon: '🌱', desc: 'Reach level 5.',                  cat: 'levels',   condition: (p) => p.level >= 5,   rewardXP: 0 },
            { id: 'level_10',   name: 'Apprentice',      icon: '📖', desc: 'Reach level 10.',                 cat: 'levels',   condition: (p) => p.level >= 10,  rewardXP: 0 },
            { id: 'level_20',   name: 'Journeyman',      icon: '🗺️', desc: 'Reach level 20.',                 cat: 'levels',   condition: (p) => p.level >= 20,  rewardXP: 0 },
            { id: 'level_30',   name: 'Expert',          icon: '⚔️', desc: 'Reach level 30.',                 cat: 'levels',   condition: (p) => p.level >= 30,  rewardXP: 0 },
            { id: 'level_50',   name: 'Master',          icon: '🏅', desc: 'Reach level 50.',                 cat: 'levels',   condition: (p) => p.level >= 50,  rewardXP: 0 },
            { id: 'level_80',   name: 'Transcendent',    icon: '👑', desc: 'Reach max level 80.',             cat: 'levels',   condition: (p) => p.level >= 80,  rewardXP: 5000 },

            // === FLOOR CLEARS ===
            { id: 'floor_1',    name: 'First Steps',     icon: '👣', desc: 'Clear floor 1.',                  cat: 'floors',   condition: (p) => p.floorsCleared.includes(1),  rewardXP: 100 },
            { id: 'floor_5',    name: 'Dungeon Delver',  icon: '🕯️', desc: 'Clear floor 5.',                  cat: 'floors',   condition: (p) => p.floorsCleared.includes(5),  rewardXP: 250 },
            { id: 'floor_10',   name: 'First Boss',      icon: '👑', desc: 'Defeat the Goblin King.',          cat: 'floors',   condition: (p) => p.floorsCleared.includes(10), rewardXP: 800 },
            { id: 'floor_20',   name: 'Golem Slayer',    icon: '🗿', desc: 'Defeat the Stone Golem.',          cat: 'floors',   condition: (p) => p.floorsCleared.includes(20), rewardXP: 1500 },
            { id: 'floor_25',   name: 'Halfway There',   icon: '🏃', desc: 'Clear floor 25.',                  cat: 'floors',   condition: (p) => p.floorsCleared.includes(25), rewardXP: 2000 },
            { id: 'floor_30',   name: 'Wraith Killer',   icon: '👻', desc: 'Defeat the Shadow Wraith.',        cat: 'floors',   condition: (p) => p.floorsCleared.includes(30), rewardXP: 3000 },
            { id: 'floor_40',   name: 'Dragon Bane',     icon: '🐉', desc: 'Defeat the Dragon Warlord.',       cat: 'floors',   condition: (p) => p.floorsCleared.includes(40), rewardXP: 5000 },
            { id: 'floor_50',   name: 'Demon Slayer',    icon: '😈', desc: 'Defeat the Demon Overlord.',       cat: 'floors',   condition: (p) => p.floorsCleared.includes(50), rewardXP: 10000 },
            { id: 'all_bosses', name: 'Boss Collector',  icon: '🏆', desc: 'Defeat all 5 bosses.',             cat: 'floors',   condition: (p) => [10,20,30,40,50].every(f => p.floorsCleared.includes(f)), rewardXP: 5000 },

            // === ITEM COLLECTION ===
            { id: 'item_first',     name: 'Looter',            icon: '🎁', desc: 'Collect your first item.',      cat: 'items', condition: (p) => p.totalItemsCollected >= 1,   rewardXP: 50 },
            { id: 'item_10',        name: 'Pack Rat',          icon: '🎒', desc: 'Collect 10 items.',             cat: 'items', condition: (p) => p.totalItemsCollected >= 10,  rewardXP: 200 },
            { id: 'item_50',        name: 'Hoarder',           icon: '📦', desc: 'Collect 50 items.',             cat: 'items', condition: (p) => p.totalItemsCollected >= 50,  rewardXP: 600 },
            { id: 'item_magic',     name: 'Magic User',        icon: '✨', desc: 'Collect 10 Magic-rarity items.',cat: 'items', condition: (p) => (p.rarityCount[2]||0) >= 10,  rewardXP: 400 },
            { id: 'item_epic',      name: 'Epic Guardian',     icon: '💜', desc: 'Collect 5 Epic items.',         cat: 'items', condition: (p) => (p.rarityCount[3]||0) >= 5,   rewardXP: 800 },
            { id: 'item_legend',    name: 'Legend Bearer',     icon: '🌟', desc: 'Collect your first Legend.',   cat: 'items', condition: (p) => (p.rarityCount[4]||0) >= 1,   rewardXP: 1500 },
            { id: 'item_legend_5',  name: 'Legend Hoarder',    icon: '⭐', desc: 'Collect 5 Legend items.',      cat: 'items', condition: (p) => (p.rarityCount[4]||0) >= 5,   rewardXP: 4000 },
            { id: 'equip_all',      name: 'Fully Equipped',    icon: '🧰', desc: 'Fill all 10 equipment slots.', cat: 'items', condition: (p) => Object.values(p.equipment).filter(Boolean).length >= 10, rewardXP: 1000 },

            // === DAMAGE MILESTONES ===
            { id: 'dmg_100',    name: 'First Strike',     icon: '💥', desc: 'Deal 100 total damage.',          cat: 'damage', condition: (p) => p.totalDamageDealt >= 100,    rewardXP: 50 },
            { id: 'dmg_1000',   name: 'Hundred Hitter',   icon: '💢', desc: 'Deal 1,000 total damage.',        cat: 'damage', condition: (p) => p.totalDamageDealt >= 1000,   rewardXP: 200 },
            { id: 'dmg_10000',  name: 'Decimator',        icon: '🔥', desc: 'Deal 10,000 total damage.',       cat: 'damage', condition: (p) => p.totalDamageDealt >= 10000,  rewardXP: 800 },
            { id: 'dmg_100000', name: 'Unstoppable',      icon: '⚡', desc: 'Deal 100,000 total damage.',      cat: 'damage', condition: (p) => p.totalDamageDealt >= 100000, rewardXP: 3000 },

            // === SURVIVAL ===
            { id: 'low_hp',     name: 'Lucky Escape',     icon: '❤️', desc: 'Survive with under 10% HP.',      cat: 'survival', condition: (p) => p.survivedLowHP,  rewardXP: 300 },
            { id: 'no_death_5', name: 'Untouchable',      icon: '🛡️', desc: 'Clear 5 floors without dying.',   cat: 'survival', condition: (p) => p.noDeathStreak >= 5, rewardXP: 1000 },
            { id: 'no_death_10',name: 'Immortal',         icon: '✨', desc: 'Clear 10 floors without dying.',  cat: 'survival', condition: (p) => p.noDeathStreak >= 10, rewardXP: 3000 },
            { id: 'death_10',   name: 'Death Wish',       icon: '💀', desc: 'Die 10 times and keep going.',    cat: 'survival', condition: (p) => p.deathCount >= 10, rewardXP: 200 },

            // === POTIONS ===
            { id: 'potion_1',   name: 'Bottoms Up',       icon: '🧪', desc: 'Use your first potion.',          cat: 'potions', condition: (p) => p.potionsUsed >= 1,   rewardXP: 50 },
            { id: 'potion_10',  name: 'Potion Drinker',   icon: '💊', desc: 'Use 10 potions.',                 cat: 'potions', condition: (p) => p.potionsUsed >= 10,  rewardXP: 150 },
            { id: 'potion_50',  name: 'Potion Addict',    icon: '🍶', desc: 'Use 50 potions.',                 cat: 'potions', condition: (p) => p.potionsUsed >= 50,  rewardXP: 400 },

            // === SKILL USE ===
            { id: 'skill_10',   name: 'Skill Learner',    icon: '📚', desc: 'Use skills 10 times.',            cat: 'skills',  condition: (p) => p.skillsUsed >= 10,   rewardXP: 200 },
            { id: 'skill_100',  name: 'Skill Master',     icon: '🎯', desc: 'Use skills 100 times.',           cat: 'skills',  condition: (p) => p.skillsUsed >= 100,  rewardXP: 800 },
            { id: 'all_skills', name: 'Versatile',        icon: '🌈', desc: 'Unlock all 4 skills.',            cat: 'skills',  condition: (p) => p.skills.length >= 4, rewardXP: 1500 },

            // === QUESTS ===
            { id: 'quest_1',    name: 'Quest Starter',    icon: '📋', desc: 'Complete your first quest.',      cat: 'quests',  condition: (p) => p.totalQuestsDone >= 1,   rewardXP: 100 },
            { id: 'quest_10',   name: 'Quest Master',     icon: '📜', desc: 'Complete 10 quests.',             cat: 'quests',  condition: (p) => p.totalQuestsDone >= 10,  rewardXP: 500 },
            { id: 'quest_30',   name: 'Quest Champion',   icon: '🏅', desc: 'Complete 30 quests.',             cat: 'quests',  condition: (p) => p.totalQuestsDone >= 30,  rewardXP: 1500 },
            { id: 'quest_all',  name: 'Quest Legend',     icon: '🌟', desc: 'Complete all 150 quests.',        cat: 'quests',  condition: (p) => p.totalQuestsDone >= 150, rewardXP: 10000 },

            // === CHESTS ===
            { id: 'chest_1',    name: 'Treasure Seeker',  icon: '📦', desc: 'Open your first chest.',          cat: 'chests',  condition: (p) => p.chestsOpened >= 1,  rewardXP: 100 },
            { id: 'chest_20',   name: 'Treasure Hunter',  icon: '🗝️', desc: 'Open 20 chests.',                 cat: 'chests',  condition: (p) => p.chestsOpened >= 20, rewardXP: 600 },

            // === SPECIAL ===
            {
                id: 'master_beater',
                name: 'Master Beater',
                icon: '🏆',
                desc: 'Beater of all floors — Clear all 50 dungeon floors!',
                cat: 'special',
                condition: (p) => p.floorsCleared.length >= 50,
                rewardXP: 99999,
                reward(player) {
                    // Award Excalibur
                    const excalibur = RG.ItemFactory.generateExcalibur();
                    player.inventory.push(excalibur);
                    player.totalItemsCollected++;
                    RG.EventBus.emit('item:collected', { item: excalibur });
                    RG.EventBus.emit('notification', {
                        type: 'loot',
                        title: '⚡ Excalibur Obtained!',
                        desc: 'The legendary blade is yours!'
                    });
                }
            }
        ],

        init() {
            this.byCategory = {};
            for (const a of this.list) {
                if (!this.byCategory[a.cat]) this.byCategory[a.cat] = [];
                this.byCategory[a.cat].push(a);
            }
        },

        getById(id) {
            return this.list.find(a => a.id === id);
        }
    };

    // Initialize categories
    RG.AchievementData.init();
})(window.RG);
