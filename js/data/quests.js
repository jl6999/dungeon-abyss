(function(RG) {
    // Generate 250 quests (5 per floor × 50 floors) programmatically.
    // Quest 5 is repeatable — its 'repeatable: true' flag is handled by QuestManager.
    function buildQuests() {
        const quests = [];
        const monsterNames = ['Goblins','Orcs','Skeletons','Zombies','Trolls','Lizardmen',
            'Harpies','Dark Elves','Werewolves','Vampires','Golems','Dragon Whelps',
            'Demon Imps','Shadow Specters','Liches'];

        for (let floor = 1; floor <= 50; floor++) {
            const tier = Math.floor((floor - 1) / 10); // 0-4
            const diffMult = 1 + floor * 0.12;
            const xpBase = Math.floor((100 + floor * 30) * diffMult);
            const rewardRarity = Math.min(4, Math.floor(floor / 12));

            const monIdx = Math.min(monsterNames.length - 1, Math.floor(floor / 4));
            const mon = monsterNames[monIdx];
            const monPrev = monsterNames[Math.max(0, monIdx - 1)];

            // Quest 1: Kill X monsters
            const killTarget = Math.floor(3 + floor * 0.6 + tier * 2);
            quests.push({
                id: `q_${floor}_1`,
                floor,
                type: 'kill',
                title: `Cull the ${mon}`,
                description: `Kill ${killTarget} ${mon} on floor ${floor}.`,
                target: killTarget,
                rewardXP: xpBase,
                rewardRarity,
                rewardDesc: `${xpBase} XP + item`
            });

            // Quest 2: survive / chest / damage / collect (alternates)
            const q2Type = ['survive', 'chest', 'damage', 'collect'][floor % 4];
            if (q2Type === 'survive') {
                quests.push({
                    id: `q_${floor}_2`, floor, type: 'survive',
                    title: `Untouchable`,
                    description: `Clear floor ${floor} without dying.`,
                    target: 1,
                    rewardXP: Math.floor(xpBase * 1.5),
                    rewardRarity: Math.min(4, rewardRarity + 1),
                    rewardDesc: `${Math.floor(xpBase * 1.5)} XP + rare item`
                });
            } else if (q2Type === 'chest') {
                quests.push({
                    id: `q_${floor}_2`, floor, type: 'chest',
                    title: `Treasure Hunter`,
                    description: `Find the hidden chest on floor ${floor}.`,
                    target: 1,
                    rewardXP: Math.floor(xpBase * 1.2),
                    rewardRarity: Math.min(4, rewardRarity + 1),
                    rewardDesc: `${Math.floor(xpBase * 1.2)} XP + quality item`
                });
            } else if (q2Type === 'damage') {
                const dmgTarget = Math.floor(200 + floor * 80 + tier * 200);
                quests.push({
                    id: `q_${floor}_2`, floor, type: 'damage',
                    title: `Overwhelming Force`,
                    description: `Deal ${dmgTarget} total damage on floor ${floor}.`,
                    target: dmgTarget,
                    rewardXP: Math.floor(xpBase * 1.3),
                    rewardRarity,
                    rewardDesc: `${Math.floor(xpBase * 1.3)} XP + item`
                });
            } else {
                const collectTarget = Math.floor(1 + floor * 0.12);
                quests.push({
                    id: `q_${floor}_2`, floor, type: 'collect',
                    title: `Hoarder`,
                    description: `Collect ${collectTarget} items on floor ${floor}.`,
                    target: collectTarget,
                    rewardXP: Math.floor(xpBase * 1.1),
                    rewardRarity,
                    rewardDesc: `${Math.floor(xpBase * 1.1)} XP + item`
                });
            }

            // Quest 3: Damage + kill master quest
            const dmgTarget3 = Math.floor(300 + floor * 60 + tier * 300);
            quests.push({
                id: `q_${floor}_3`, floor, type: 'damage',
                title: `Slaughterer`,
                description: `Deal ${dmgTarget3} total damage and kill ${Math.floor(killTarget * 0.7)} ${monPrev} on floor ${floor}.`,
                target: dmgTarget3,
                killTarget: Math.floor(killTarget * 0.7),
                rewardXP: Math.floor(xpBase * 2.0),
                rewardRarity: Math.min(4, rewardRarity + 1),
                rewardDesc: `${Math.floor(xpBase * 2.0)} XP + quality item`
            });

            // Quest 4: Bosshunt — defeat the floor champion (first kill counts)
            quests.push({
                id: `q_${floor}_4`, floor, type: 'bosshunt',
                title: `Seek & Destroy`,
                description: `Defeat the elite ${mon} champion on floor ${floor}.`,
                target: 1,
                rewardXP: Math.floor(xpBase * 2.5),
                rewardRarity: Math.min(4, rewardRarity + 2),
                rewardDesc: `${Math.floor(xpBase * 2.5)} XP + epic+ item`
            });

            // Quest 5: Repeatable — kill X monsters, scales XP per repeat
            const repKillTarget = Math.floor(5 + floor * 0.3);
            const repXP = Math.floor((50 + floor * 15) * diffMult);
            quests.push({
                id: `q_${floor}_5`, floor, type: 'kill_repeatable',
                title: `Endless Slaughter`,
                description: `Kill ${repKillTarget} enemies (repeatable — resets on completion).`,
                target: repKillTarget,
                rewardXP: repXP,
                rewardRarity: undefined,
                rewardDesc: `${repXP} XP (repeatable, scales)`,
                repeatable: true
            });
        }

        return quests;
    }

    const allQuests = buildQuests();

    RG.QuestData = {
        templates: allQuests,

        getFloorQuests(floor) {
            return this.templates.filter(q => q.floor === floor);
        },

        getById(id) {
            return this.templates.find(q => q.id === id);
        }
    };
})(window.RG);
