(function(RG) {
    class Monster {
        constructor(template, level, floor, isBoss, bossData) {
            this.id       = RG.Utils.uid();
            this.type     = template.type;
            this.name     = template.name;
            this.emoji    = template.emoji;
            this.color    = template.color;
            this.level    = level;
            this.floor    = floor;
            this.isBoss   = !!isBoss;
            this.bossData = bossData || null;
            this.phase    = 0;  // 0-indexed (0, 1, 2)

            // Traits from template
            this.aggroRange     = template.aggroRange || 7;
            this.attackInterval = template.attackInterval || 1;
            this.lootChance     = isBoss ? (bossData ? bossData.lootChance : 0.8) : template.lootChance;
            this.potionChance   = template.potionChance || 0.12;
            this.regen          = template.regen || 0;
            this.critBonus      = template.critBonus || 0;
            this.dodgeChance    = template.dodgeChance || 0;
            this.lifeSteal      = template.lifeSteal || 0;
            this.magicDamage    = template.magicDamage || false;

            // Scale stats
            const s = this._computeScale(template, level, isBoss, bossData);
            this.maxHP     = s.maxHP;
            this.hp        = s.maxHP;
            this.damage    = s.damage;
            this.armor     = s.armor;
            this.xpReward  = s.xpReward;

            // Position
            this.x = 0; this.y = 0;

            // AI state
            this.aggro         = false;
            this.turnsSinceAtk = 0;
            this.path          = [];  // current pathfinding path
        }

        _computeScale(template, level, isBoss, bossData) {
            if (isBoss && bossData) {
                const l = level;
                return {
                    maxHP:    Math.floor(bossData.baseHP    * (1 + (l - 1) * 0.02)),
                    damage:   Math.floor(bossData.baseDamage * (1 + (l - 1) * 0.04)),
                    armor:    Math.floor(bossData.baseArmor  * (1 + (l - 1) * 0.04)),
                    xpReward: bossData.xpReward
                };
            }
            const gHP  = template.growthHP    || 0.08;
            const gDmg = template.growthDmg   || 0.07;
            const gArm = template.growthArmor || 0.04;
            const l    = level;
            return {
                maxHP:    Math.max(1, Math.floor(template.baseHP     * (1 + (l - 1) * gHP))),
                damage:   Math.max(1, Math.floor(template.baseDamage * (1 + (l - 1) * gDmg))),
                armor:    Math.max(0, Math.floor(template.baseArmor  * (1 + (l - 1) * gArm))),
                xpReward: Math.floor(template.baseXP * (1 + (l - 1) * 0.10))
            };
        }

        applyPhaseMultipliers(phase) {
            if (!this.bossData || !this.bossData.phases[phase]) return;
            const ph = this.bossData.phases[phase];
            const baseTemplate = { baseHP: this.bossData.baseHP, baseDamage: this.bossData.baseDamage, baseArmor: this.bossData.baseArmor, xpReward: this.bossData.xpReward };
            const base = this._computeScale(baseTemplate, this.level, true, this.bossData);
            const prevMaxHP = this.maxHP;
            this.maxHP  = Math.floor(base.maxHP   * ph.armorMultiplier * 0.8);  // HP stays lower post-phase
            this.damage = Math.floor(base.damage  * ph.damageMultiplier);
            this.armor  = Math.floor(base.armor   * ph.armorMultiplier);
            if (ph.dodgeChance !== undefined) this.dodgeChance = ph.dodgeChance;
            if (ph.lifeSteal   !== undefined) this.lifeSteal   = ph.lifeSteal;
            if (ph.aoeDamagePerTurn !== undefined) this.aoeDamagePerTurn = ph.aoeDamagePerTurn;
            // Keep HP ratio
            this.hp = Math.floor((this.hp / prevMaxHP) * this.maxHP);
        }

        checkPhaseTransition() {
            if (!this.isBoss || !this.bossData) return false;
            const pct = this.hp / this.maxHP;
            const phases = this.bossData.phases;
            let newPhase = 0;
            for (let i = phases.length - 1; i >= 0; i--) {
                if (pct <= phases[i].threshold) { newPhase = i; break; }
            }
            // Phases are entered in order (0 -> 1 -> 2)
            for (let i = this.phase + 1; i < phases.length; i++) {
                if (pct <= phases[i].threshold && this.phase < i) {
                    this.phase = i;
                    this.applyPhaseMultipliers(i);
                    RG.EventBus.emit('boss:phaseChange', { boss: this, phase: i, phaseDef: phases[i] });
                    return true;
                }
            }
            return false;
        }

        // AI update — called each monster turn
        update(dungeon, player) {
            if (this.hp <= 0) return;

            // Regen
            if (this.regen > 0) {
                this.hp = Math.min(this.maxHP, this.hp + this.regen);
            }

            const dist = RG.Utils.manhattanDist(this.x, this.y, player.x, player.y);

            // Aggro check
            if (!this.aggro && dist <= this.aggroRange) {
                this.aggro = true;
            }
            if (!this.aggro) return;

            // Attack if adjacent
            if (dist === 1) {
                this.turnsSinceAtk++;
                if (this.turnsSinceAtk >= this.attackInterval) {
                    this.turnsSinceAtk = 0;
                    RG.EventBus.emit('monster:attack', { monster: this, player });
                }
                return;
            }

            // Move toward player
            this._moveToward(dungeon, player);
        }

        _moveToward(dungeon, player) {
            // Try direct step first (faster than full BFS every turn)
            const dx = Math.sign(player.x - this.x);
            const dy = Math.sign(player.y - this.y);

            const candidates = [];
            if (dx !== 0) candidates.push({ x: this.x + dx, y: this.y });
            if (dy !== 0) candidates.push({ x: this.x, y: this.y + dy });
            if (dx !== 0 && dy !== 0) candidates.push({ x: this.x + dx, y: this.y + dy });

            for (const c of candidates) {
                if (dungeon.isWalkable(c.x, c.y) && !dungeon.getMonsterAt(c.x, c.y)) {
                    if (c.x === player.x && c.y === player.y) return;  // don't step on player
                    this.x = c.x;
                    this.y = c.y;
                    return;
                }
            }

            // Fallback: BFS path
            const path = RG.Utils.bfsPath(dungeon.tiles, this.x, this.y, player.x, player.y, 20);
            if (path && path.length > 0) {
                const next = path[0];
                if (!dungeon.getMonsterAt(next.x, next.y) && !(next.x === player.x && next.y === player.y)) {
                    this.x = next.x;
                    this.y = next.y;
                }
            }
        }

        dropLoot(floor) {
            const drops = [];
            // Determine if item drops
            const baseChance = this.lootChance;
            const floorBonus = floor * 0.004;
            if (Math.random() < baseChance + floorBonus) {
                const item = RG.ItemFactory.generate(floor);
                drops.push({ type: 'item', item });
            }
            // Potion drops
            if (Math.random() < this.potionChance) {
                drops.push({ type: Math.random() < 0.7 ? 'hpPotion' : 'mpPotion' });
            }
            // Boss guaranteed loot
            if (this.isBoss && this.bossData && this.bossData.guaranteedRarity !== undefined) {
                const bonusItem = RG.ItemFactory.generate(floor, this.bossData.guaranteedRarity);
                drops.push({ type: 'item', item: bonusItem });
            }
            // Gold drop
            const goldAmt = RG.CONST.goldDrop(this.level, floor);
            drops.push({ type: 'gold', amount: goldAmt });
            return drops;
        }

        serialize() {
            return {
                id: this.id, type: this.type, name: this.name,
                emoji: this.emoji, color: this.color,
                level: this.level, floor: this.floor,
                isBoss: this.isBoss, phase: this.phase,
                maxHP: this.maxHP, hp: this.hp,
                damage: this.damage, armor: this.armor,
                x: this.x, y: this.y, aggro: this.aggro,
                xpReward: this.xpReward,
                aggroRange: this.aggroRange, attackInterval: this.attackInterval,
                lootChance: this.lootChance, potionChance: this.potionChance,
                regen: this.regen, dodgeChance: this.dodgeChance,
                lifeSteal: this.lifeSteal, critBonus: this.critBonus,
                aoeDamagePerTurn: this.aoeDamagePerTurn || 0
            };
        }

        static deserialize(data) {
            // Find template
            const template = RG.MonsterData.getByType(data.type) ||
                             RG.BossData.bosses.find(b => b.type === data.type) ||
                             RG.MonsterData.templates[0];
            const bossData = data.isBoss ? RG.BossData.getByFloor(data.floor) : null;
            const m = new Monster(template, data.level, data.floor, data.isBoss, bossData);
            Object.assign(m, {
                id: data.id, phase: data.phase || 0,
                maxHP: data.maxHP, hp: data.hp,
                damage: data.damage, armor: data.armor,
                x: data.x, y: data.y, aggro: data.aggro || false,
                xpReward: data.xpReward,
                aoeDamagePerTurn: data.aoeDamagePerTurn || 0
            });
            return m;
        }
    }

    RG.Monster = Monster;
})(window.RG);
