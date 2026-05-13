(function(RG) {
    class QuestManager {
        constructor(floor) {
            this.floor     = floor;
            this.quests    = RG.QuestData.getFloorQuests(floor);
            this.progress  = {};
            this.completed = new Set();
            // Tracks how many times each repeatable quest has been finished
            this._repeatableCounts = {};
            this._diedThisFloor       = false;
            this._floorDamageDone     = 0;
            this._floorItemsCollected = 0;
            this._floorKills          = 0;
            this._floorChestOpened    = false;
            this._bosshuntDone        = false; // quest 4 completes on first kill

            this._onKill  = (e) => this._handleKill(e);
            this._onItem  = (e) => this._handleItem(e);
            this._onChest = (e) => this._handleChest(e);
            this._onDie   = ()  => { this._diedThisFloor = true; };
            this._onHit   = (e) => this._handleHit(e);

            RG.EventBus.on('monster:died',   this._onKill);
            RG.EventBus.on('item:collected', this._onItem);
            RG.EventBus.on('chest:opened',   this._onChest);
            RG.EventBus.on('player:died',    this._onDie);
            RG.EventBus.on('combat:hit',     this._onHit);
        }

        _handleKill(e) {
            if (!e || !e.monster) return;
            this._floorKills++;

            for (const q of this.quests) {
                if (q.type === 'kill') {
                    if (this.completed.has(q.id)) continue;
                    this.progress[q.id] = (this.progress[q.id] || 0) + 1;
                    if (this.progress[q.id] >= q.target) this._complete(q);

                } else if (q.type === 'damage' && q.killTarget) {
                    if (this.completed.has(q.id)) continue;
                    this.progress[q.id + '_kills'] = (this.progress[q.id + '_kills'] || 0) + 1;
                    this._checkDamageQuest(q);

                } else if (q.type === 'bosshunt') {
                    // First kill on floor completes the bosshunt quest
                    if (this.completed.has(q.id)) continue;
                    this.progress[q.id] = 1;
                    this._complete(q);

                } else if (q.type === 'kill_repeatable') {
                    // Repeatable quest — never permanently completed
                    this.progress[q.id] = (this.progress[q.id] || 0) + 1;
                    if (this.progress[q.id] >= q.target) {
                        this._completeRepeatable(q);
                    }
                }
            }
        }

        _completeRepeatable(quest) {
            const count = (this._repeatableCounts[quest.id] || 0) + 1;
            this._repeatableCounts[quest.id] = count;
            this.progress[quest.id] = 0; // reset so player can do it again

            // XP scales by 10% per completion
            const scaledXP = Math.floor(quest.rewardXP * (1 + count * 0.10));
            RG.EventBus.emit('quest:repeatCompleted', { quest, scaledXP, count });
        }

        _handleItem(e) {
            this._floorItemsCollected++;
            for (const q of this.quests) {
                if (this.completed.has(q.id)) continue;
                if (q.type === 'collect') {
                    this.progress[q.id] = (this.progress[q.id] || 0) + 1;
                    if (this.progress[q.id] >= q.target) this._complete(q);
                }
            }
        }

        _handleChest(e) {
            this._floorChestOpened = true;
            for (const q of this.quests) {
                if (this.completed.has(q.id)) continue;
                if (q.type === 'chest') {
                    this.progress[q.id] = 1;
                    this._complete(q);
                }
            }
        }

        _handleHit(e) {
            if (!e || e.attacker !== 'player') return;
            this._floorDamageDone += (e.damage || 0);
            for (const q of this.quests) {
                if (this.completed.has(q.id)) continue;
                if (q.type === 'damage') {
                    this.progress[q.id] = this._floorDamageDone;
                    this._checkDamageQuest(q);
                }
            }
        }

        _checkDamageQuest(q) {
            if (this.completed.has(q.id)) return;
            const dmgOK  = (this.progress[q.id] || 0) >= q.target;
            const killOK = !q.killTarget || (this.progress[q.id + '_kills'] || 0) >= q.killTarget;
            if (dmgOK && killOK) this._complete(q);
        }

        onFloorCleared() {
            for (const q of this.quests) {
                if (this.completed.has(q.id)) continue;
                if (q.type === 'survive' && !this._diedThisFloor) {
                    this.progress[q.id] = 1;
                    this._complete(q);
                }
            }
        }

        _complete(quest) {
            if (this.completed.has(quest.id)) return;
            this.completed.add(quest.id);
            RG.EventBus.emit('quest:completed', { quest });
        }

        getStatus() {
            return this.quests.map(q => ({
                ...q,
                progress:    this.progress[q.id] || 0,
                done:        this.completed.has(q.id),
                completions: this._repeatableCounts[q.id] || 0
            }));
        }

        destroy() {
            RG.EventBus.off('monster:died',   this._onKill);
            RG.EventBus.off('item:collected', this._onItem);
            RG.EventBus.off('chest:opened',   this._onChest);
            RG.EventBus.off('player:died',    this._onDie);
            RG.EventBus.off('combat:hit',     this._onHit);
        }

        serialize() {
            return {
                floor:            this.floor,
                progress:         { ...this.progress },
                completed:        Array.from(this.completed),
                repeatableCounts: { ...this._repeatableCounts }
            };
        }

        static deserialize(data) {
            const qm = new QuestManager(data.floor);
            qm.progress           = { ...(data.progress || {}) };
            qm.completed          = new Set(data.completed || []);
            qm._repeatableCounts  = { ...(data.repeatableCounts || {}) };
            return qm;
        }
    }

    RG.QuestManager = QuestManager;
})(window.RG);
