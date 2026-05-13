(function(RG) {
    RG.Combat = {
        // Player attacks a monster (basic attack — critChance removed with AGI)
        playerAttack(player, monster) {
            // Check monster dodge
            if (monster.dodgeChance > 0 && Math.random() < monster.dodgeChance) {
                RG.EventBus.emit('combat:miss', { attacker: 'player', target: monster });
                return { damage: 0, missed: true };
            }

            const armorReduction = monster.magicDamage ? Math.floor(monster.armor * 0.5) : monster.armor;
            const raw   = player.damage;
            const final = Math.max(1, raw - armorReduction);

            monster.hp -= final;
            player.totalDamageDealt += final;

            RG.EventBus.emit('combat:hit', { attacker: 'player', target: monster, damage: final });

            if (monster.hp <= 0) {
                this._monsterDeath(player, monster);
            } else {
                monster.checkPhaseTransition();
            }

            return { damage: final, killed: monster.hp <= 0 };
        },

        // Monster attacks the player — block chance (from DEF) checked first
        monsterAttack(monster, player) {
            // Check player evasion skill buff
            if (player.evasionTurns > 0) {
                RG.EventBus.emit('combat:miss', { attacker: monster, target: 'player' });
                return { damage: 0, evaded: true };
            }

            // Check block (from DEF stat)
            if (player.blockChance > 0 && Math.random() < player.blockChance) {
                RG.EventBus.emit('combat:block', { attacker: monster, defender: 'player' });
                return { damage: 0, blocked: true };
            }

            const raw = monster.damage;
            // Percentage-based armor reduction: armor never grants immunity, always relevant.
            // Magic damage bypasses half the player's armor (Lich special).
            const effectiveArmor = monster.magicDamage
                ? Math.floor(player.armor * 0.5)
                : player.armor;
            const dmg   = Math.max(1, Math.floor(raw * 100 / (100 + effectiveArmor)));
            const crit  = Math.random() < (monster.critBonus || 0.03);
            const final = crit ? Math.floor(dmg * 1.5) : dmg;

            player.hp -= final;
            RG.EventBus.emit('combat:hit', { attacker: monster, target: 'player', damage: final, crit });

            if (monster.lifeSteal > 0) {
                const heal = Math.floor(final * monster.lifeSteal);
                monster.hp = Math.min(monster.maxHP, monster.hp + heal);
            }

            if (monster.aoeDamagePerTurn > 0) {
                // AOE (fire, AoE) bypasses half armor — percentage formula same as main attack
                const aoeDmg = Math.max(1, Math.floor(monster.aoeDamagePerTurn * 100 / (100 + Math.floor(player.armor * 0.5))));
                player.hp -= aoeDmg;
                RG.EventBus.emit('combat:hit', { attacker: monster, target: 'player', damage: aoeDmg, isAOE: true });
            }

            if (player.hp <= 0) {
                player.hp = 0;
                RG.EventBus.emit('player:died', { killer: monster });
            }

            return { damage: final, crit };
        },

        useSkill(player, skillId, targetMonster, dungeon) {
            const skill = RG.SkillData[skillId];
            if (!skill) return { failed: true, reason: 'Unknown skill' };
            if (!player.skills.includes(skillId)) return { failed: true, reason: 'Skill not unlocked' };
            if (player.mp < skill.mpCost) return { failed: true, reason: 'Not enough MP' };
            if ((player.skillCooldowns[skillId] || 0) > 0) return { failed: true, reason: 'On cooldown' };

            player.mp -= skill.mpCost;
            player.skillCooldowns[skillId] = skill.cooldown;
            player.skillsUsed++;

            const result = skill.execute(player, targetMonster, dungeon);
            RG.EventBus.emit('skill:used', { skillId, player, result });
            return result;
        },

        _monsterDeath(player, monster) {
            player.totalKills++;
            player.gainXP(monster.xpReward);
            RG.EventBus.emit('monster:died', { monster, killer: 'player' });
        },

        validateFormulas() {
            const tests = [
                { raw: 0,  armor: 0,  expected: 1  },
                { raw: 10, armor: 5,  expected: 5  },
                { raw: 5,  armor: 10, expected: 1  },
                { raw: 20, armor: 3,  expected: 17 }
            ];
            return tests.every(t => Math.max(1, t.raw - t.armor) === t.expected);
        }
    };
})(window.RG);
