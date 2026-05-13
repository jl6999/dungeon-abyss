(function(RG) {
    class AchievementManager {
        constructor() {
            this.unlocked = new Set();  // achievement IDs

            // Bind event handlers to check achievements after relevant events
            this._onKill   = () => this._check('kills', 'damage');
            this._onLevel  = () => this._check('levels');
            this._onFloor  = () => this._check('floors');
            this._onItem   = () => this._check('items');
            this._onPotion = () => this._check('potions');
            this._onSkill  = () => this._check('skills');
            this._onQuest  = () => this._check('quests');
            this._onChest  = () => this._check('chests');
            this._onHit    = () => this._check('damage');
            this._onDie    = () => this._check('survival');
            this._onTurn   = () => this._check('survival');

            RG.EventBus.on('monster:died',       this._onKill);
            RG.EventBus.on('player:levelUp',     this._onLevel);
            RG.EventBus.on('floor:cleared',      this._onFloor);
            RG.EventBus.on('item:collected',     this._onItem);
            RG.EventBus.on('player:healed',      this._onPotion);
            RG.EventBus.on('skill:used',         this._onSkill);
            RG.EventBus.on('quest:completed',    this._onQuest);
            RG.EventBus.on('chest:opened',       this._onChest);
            RG.EventBus.on('combat:hit',         this._onHit);
            RG.EventBus.on('player:died',        this._onDie);
            RG.EventBus.on('turn:end',           this._onTurn);
        }

        _check(...categories) {
            if (!RG.game || !RG.game.player) return;
            const player = RG.game.player;
            for (const cat of categories) {
                const defs = RG.AchievementData.byCategory[cat] || [];
                for (const def of defs) {
                    if (!this.unlocked.has(def.id)) {
                        try {
                            if (def.condition(player, RG.game)) {
                                this._unlock(def, player);
                            }
                        } catch (e) { /* silently skip condition errors */ }
                    }
                }
            }
            // Check special category always
            const specials = RG.AchievementData.byCategory['special'] || [];
            for (const def of specials) {
                if (!this.unlocked.has(def.id)) {
                    try {
                        if (def.condition(player, RG.game)) {
                            this._unlock(def, player);
                        }
                    } catch (e) { /* skip */ }
                }
            }
        }

        _unlock(def, player) {
            if (this.unlocked.has(def.id)) return;
            this.unlocked.add(def.id);
            player.totalQuestsDone;  // keep reference

            // Grant XP reward
            if (def.rewardXP && def.rewardXP > 0) {
                player.gainXP(def.rewardXP);
            }

            // Execute special reward function
            if (typeof def.reward === 'function') {
                def.reward(player);
            }

            RG.EventBus.emit('achievement:unlocked', { def });
            RG.EventBus.emit('notification', {
                type: 'achievement',
                title: `🏆 Achievement: ${def.name}`,
                desc: def.desc
            });
        }

        // Force-check all achievements (e.g., on load)
        checkAll() {
            if (!RG.game || !RG.game.player) return;
            const cats = Object.keys(RG.AchievementData.byCategory);
            this._check(...cats, 'special');
        }

        serialize() {
            return { unlocked: Array.from(this.unlocked) };
        }

        static deserialize(data) {
            const am = new AchievementManager();
            am.unlocked = new Set(data.unlocked || []);
            return am;
        }

        destroy() {
            RG.EventBus.off('monster:died',     this._onKill);
            RG.EventBus.off('player:levelUp',   this._onLevel);
            RG.EventBus.off('floor:cleared',    this._onFloor);
            RG.EventBus.off('item:collected',   this._onItem);
            RG.EventBus.off('player:healed',    this._onPotion);
            RG.EventBus.off('skill:used',       this._onSkill);
            RG.EventBus.off('quest:completed',  this._onQuest);
            RG.EventBus.off('chest:opened',     this._onChest);
            RG.EventBus.off('combat:hit',       this._onHit);
            RG.EventBus.off('player:died',      this._onDie);
            RG.EventBus.off('turn:end',         this._onTurn);
        }
    }

    RG.AchievementManager = AchievementManager;
})(window.RG);
