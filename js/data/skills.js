(function(RG) {
    RG.SkillData = {
        powerStrike: {
            id: 'powerStrike',
            name: 'Power Strike',
            icon: '⚔️',
            description: 'Deal 2.5x weapon damage to target enemy.',
            mpCost: 10,
            cooldown: 3,
            unlockLevel: 1,
            execute(player, targetMonster, dungeon) {
                if (!targetMonster) {
                    // Find adjacent monster to attack
                    const dirs = [{dx:0,dy:-1},{dx:0,dy:1},{dx:-1,dy:0},{dx:1,dy:0}];
                    for (const d of dirs) {
                        const m = dungeon.getMonsterAt(player.x + d.dx, player.y + d.dy);
                        if (m && m.hp > 0) { targetMonster = m; break; }
                    }
                }
                if (!targetMonster) return { failed: true, reason: 'No target' };
                const baseDmg = player.damage;
                const skillMult = 2.5 * player.skillDamageMult;
                const raw = Math.floor(baseDmg * skillMult);
                const dmg = Math.max(1, raw - targetMonster.armor);
                const crit = Math.random() < player.critChance;
                const final = crit ? Math.floor(dmg * 1.5) : dmg;
                targetMonster.hp -= final;
                player.totalDamageDealt += final;
                RG.EventBus.emit('combat:hit', { attacker: 'player', target: targetMonster, damage: final, crit, skill: 'Power Strike' });
                if (targetMonster.hp <= 0) RG.EventBus.emit('monster:died', { monster: targetMonster, killer: 'player' });
                return { damage: final, crit, killed: targetMonster.hp <= 0 };
            }
        },

        evasionRoll: {
            id: 'evasionRoll',
            name: 'Evasion Roll',
            icon: '💨',
            description: 'Dodge the next attack completely. Lasts 3 turns.',
            mpCost: 15,
            cooldown: 5,
            unlockLevel: 10,
            execute(player, target, dungeon) {
                player.evasionTurns = 3;
                RG.EventBus.emit('combat:skill', { skill: 'Evasion Roll', effect: 'evasion', turns: 3 });
                return { effect: 'evasion', duration: 3 };
            }
        },

        heal: {
            id: 'heal',
            name: 'Heal',
            icon: '💚',
            description: 'Restore 35% of your max HP.',
            mpCost: 25,
            cooldown: 8,
            unlockLevel: 20,
            execute(player, target, dungeon) {
                const healAmt = Math.floor(player.maxHP * 0.35 * player.skillDamageMult);
                const before = player.hp;
                player.hp = Math.min(player.maxHP, player.hp + healAmt);
                const actual = player.hp - before;
                RG.EventBus.emit('combat:skill', { skill: 'Heal', effect: 'heal', amount: actual });
                return { healed: actual };
            }
        },

        arcaneBlast: {
            id: 'arcaneBlast',
            name: 'Arcane Blast',
            icon: '🔥',
            description: 'Deal 3x Energy-scaled damage to all adjacent enemies.',
            mpCost: 40,
            cooldown: 10,
            unlockLevel: 35,
            execute(player, target, dungeon) {
                const dirs = [
                    {dx:0,dy:-1},{dx:0,dy:1},{dx:-1,dy:0},{dx:1,dy:0},
                    {dx:-1,dy:-1},{dx:1,dy:-1},{dx:-1,dy:1},{dx:1,dy:1}
                ];
                const baseDmg = Math.floor((player.damage + player.allocated.ene * 3) * 3.0 * player.skillDamageMult);
                const hits = [];
                for (const d of dirs) {
                    const m = dungeon.getMonsterAt(player.x + d.dx, player.y + d.dy);
                    if (m && m.hp > 0) {
                        const dmg = Math.max(1, baseDmg - Math.floor(m.armor * 0.5));
                        m.hp -= dmg;
                        player.totalDamageDealt += dmg;
                        RG.EventBus.emit('combat:hit', { attacker: 'player', target: m, damage: dmg, skill: 'Arcane Blast' });
                        if (m.hp <= 0) RG.EventBus.emit('monster:died', { monster: m, killer: 'player' });
                        hits.push({ monster: m, damage: dmg });
                    }
                }
                RG.EventBus.emit('combat:skill', { skill: 'Arcane Blast', effect: 'aoe', hits });
                return { hits };
            }
        }
    };
})(window.RG);
