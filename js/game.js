(function(RG) {
    class Game {
        constructor() {
            this.state     = 'loading';
            this.prevState = 'mainmenu';
            this.player    = null;
            this.dungeon   = null;
            this.camera    = { x: 0, y: 0 };

            this.questManager       = null;
            this.achievementManager = null;
            this.qaValidator        = null;
            this._floorCleared     = false;

            this.renderer    = null;
            this.uiRenderer  = null;
            this.mmCanvas    = null;

            this.screens     = {};
            this.inputQueue  = [];
            this._turnLock   = false;
            this._frameCount = 0;
            this._lastTimestamp = 0;
            this._loopId = null;

            this.currentSaveSlot = 0;

            // Settings (defaults)
            this.settings = {
                sfx: true, dmgNumbers: true, minimap: true,
                tileSize: 32, autoCollect: true, autoPotion: true,
                dropRatePreset: 'scarce'
            };

            // Event handlers (stored for removal)
            this._onNotification  = (e) => this._handleNotification(e);
            this._onQuestComplete = (e) => this._handleQuestComplete(e);
            this._onQuestRepeat   = (e) => this._handleQuestRepeat(e);
            this._onAchUnlocked   = (e) => {};
            this._onMonsterDied   = (e) => this._handleMonsterDied(e);
            this._onPlayerDied    = (e) => this._handlePlayerDied(e);
            this._onBossPhase     = (e) => this._handleBossPhase(e);
            this._onSkillUnlock   = (e) => this._handleSkillUnlock(e);
            this._onLevelUp       = (e) => this._handleLevelUp(e);
            this._onMonsterAtk    = (e) => this._handleMonsterAtk(e);
        }

        init() {
            // One-shot purge of legacy V2 saves (3-slot anonymous schema).
            // Project policy on the 3→20 named-slot migration is "wipe & start fresh".
            RG.SaveManager.wipeLegacy();

            // Load settings
            const savedSettings = RG.SaveManager.getSettings();
            if (savedSettings) Object.assign(this.settings, savedSettings);

            // Set up minimap offscreen canvas
            this.mmCanvas = document.createElement('canvas');

            // Set up renderer on game canvas
            const canvas = document.getElementById('game-canvas');
            this.renderer = new RG.Renderer(canvas, this.mmCanvas);
            this.renderer.setTileSize(this.settings.tileSize || 32);

            // Screens
            const gameScreen = new RG.GameScreen(this);
            this.screens = {
                loading:   new RG.SplashScreen(this),
                mainmenu:  new RG.MainMenu(this),
                settings:  new RG.SettingsScreen(this),
                gameover:  new RG.GameOverScreen(this),
                playing:   gameScreen,
                paused:    gameScreen,
                victory:   new RG.GameOverScreen(this)
            };

            // Global event subscriptions
            RG.EventBus.on('notification',          this._onNotification);
            RG.EventBus.on('quest:completed',       this._onQuestComplete);
            RG.EventBus.on('quest:repeatCompleted', this._onQuestRepeat);
            RG.EventBus.on('monster:died',          this._onMonsterDied);
            RG.EventBus.on('player:died',           this._onPlayerDied);
            RG.EventBus.on('boss:phaseChange',      this._onBossPhase);
            RG.EventBus.on('skill:unlocked',        this._onSkillUnlock);
            RG.EventBus.on('player:levelUp',        this._onLevelUp);
            RG.EventBus.on('monster:attack',        this._onMonsterAtk);

            // Keyboard input
            document.addEventListener('keydown', (e) => this._onKeyDown(e));

            // Resize canvas whenever window resizes
            window.addEventListener('resize', () => {
                if (this.renderer) this.renderer.resize();
            });

            // Fullscreen button
            const fsBtn = document.getElementById('btn-fullscreen');
            if (fsBtn) fsBtn.addEventListener('click', () => this._toggleFullscreen());

            // Skill bar click
            for (let i = 0; i < 4; i++) {
                const el = document.getElementById(`skill-${i}`);
                if (el) {
                    el.addEventListener('click', () => {
                        if (this.state === 'playing') this.inputQueue.push(`skill${i}`);
                    });
                }
            }

            // UIRenderer created once — persistent singleton to avoid duplicate listeners
            this.uiRenderer = new RG.UIRenderer(this);

            // Start the splash screen
            this.changeState('loading');

            // Start the render loop
            this._startLoop();
        }

        _toggleFullscreen() {
            if (!document.fullscreenElement) {
                document.documentElement.requestFullscreen().catch(() => {});
            } else {
                document.exitFullscreen().catch(() => {});
            }
        }

        changeState(newState, params) {
            const prevScreen = this.screens[this.state];
            if (prevScreen && typeof prevScreen.onExit === 'function') prevScreen.onExit();

            this.prevState = this.state;
            this.state     = newState;

            // Show/hide screens
            document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
            const screenEl = document.getElementById(this._screenElId(newState));
            if (screenEl) screenEl.classList.add('active');

            // Pause overlay
            const pauseOv = document.getElementById('pause-overlay');
            if (pauseOv) pauseOv.classList.toggle('active', newState === 'paused');

            // Resize canvas when entering a game state so dimensions match container
            if ((newState === 'playing' || newState === 'paused') && this.renderer) {
                this.renderer.resize();
                if (this.player && this.dungeon) this._updateCamera();
            }

            const nextScreen = this.screens[newState];
            if (nextScreen && typeof nextScreen.onEnter === 'function') nextScreen.onEnter(params);
        }

        _screenElId(state) {
            const map = {
                loading:  'splash-screen',
                mainmenu: 'main-menu',
                settings: 'settings-screen',
                gameover: 'gameover-screen',
                playing:  'game-screen',
                paused:   'game-screen',
                victory:  'gameover-screen'
            };
            return map[state] || 'main-menu';
        }

        // ===== GAME START / LOAD =====

        startNewGame(slot, name) {
            // Name is mandatory in the named-slot model. Refuse to start without a valid one
            // so we never create a nameless save. UI layer validates first; this is the
            // defense-in-depth check.
            if (!RG.SaveManager.isValidName(name)) {
                console.error('[Game] startNewGame called with invalid name:', name);
                alert('Character name must be 3-12 letters or digits.');
                return;
            }
            this.currentSaveSlot = slot;
            this.player = new RG.Player();
            this.player.name = name;
            this.achievementManager = new RG.AchievementManager();
            this._loadFloor(1);

            // Self-validation: confirm the new player round-trips through save/load.
            // Warns only — never blocks gameplay.
            if (this.qaValidator) {
                const r = this.qaValidator.runtimeCheckSaveLoad(this.player);
                if (!r.passed) console.warn('[QA] startNewGame round-trip:', r.errors);
            }
        }

        continueGame(slot = 0) {
            this.currentSaveSlot = slot;
            const data = RG.SaveManager.load(slot);
            if (!data) { alert('No save found.'); return; }
            const validation = RG.SaveManager.validate(data);
            if (!validation.valid) {
                alert('Save data corrupted: ' + validation.errors.join(', '));
                return;
            }
            this.player = RG.Player.deserialize(data.player);
            this.dungeon = RG.Dungeon.deserialize(data.dungeon);
            this.achievementManager = RG.AchievementManager.deserialize(data.achievements);
            if (this.questManager) this.questManager.destroy();
            if (data.quests) {
                this.questManager = RG.QuestManager.deserialize(data.quests);
            } else {
                this.questManager = new RG.QuestManager(this.player.floor);
            }
            this._updateCamera();
            this.dungeon.updateFOV(this.player.x, this.player.y);
            this.changeState('playing');
            this._postLoadRefresh();

            // Self-validation: round-trip + inventory integrity on the loaded player.
            if (this.qaValidator) {
                const r1 = this.qaValidator.runtimeCheckSaveLoad(this.player);
                if (!r1.passed) console.warn('[QA] continueGame round-trip:', r1.errors);
                const r2 = this.qaValidator.checkInventoryIntegrity(this.player);
                if (!r2.passed) console.warn('[QA] continueGame inventory:', r2.errors);
            }
        }

        _loadFloor(floor, startAtStairs) {
            if (this.questManager) this.questManager.destroy();

            this.player.floor = floor;
            this._floorCleared = false;
            this.dungeon = new RG.Dungeon(floor).generate();

            // Connectivity QA
            if (this.qaValidator) {
                const result = this.qaValidator.checkDungeonConnectivity(this.dungeon);
                if (!result.passed) {
                    console.warn('[QA] Dungeon connectivity issue, regenerating...');
                    this.dungeon = new RG.Dungeon(floor).generate();
                }
            }

            // Place player
            const start = this.dungeon.startPos;
            this.player.x = start.x;
            this.player.y = start.y;

            this.dungeon.updateFOV(this.player.x, this.player.y);
            this._updateCamera();

            this.questManager = new RG.QuestManager(floor);

            this.changeState('playing');

            // Log entry
            if (this.uiRenderer) {
                if (RG.CONST.BOSS_FLOORS.has(floor)) {
                    this.uiRenderer.addLogEntry(`⚠️ Floor ${floor} — BOSS FLOOR!`, 'boss');
                } else {
                    this.uiRenderer.addLogEntry(`Entered floor ${floor}.`, 'system');
                }
                this.uiRenderer.addLogEntry(`Use WASD/arrows to move. Move into enemies to attack.`, 'info');
            }

            // Floor transition overlay
            this._showFloorTransition(floor);
        }

        _showFloorTransition(floor) {
            const el  = document.getElementById('floor-transition');
            const txt = document.getElementById('floor-transition-text');
            const isBoss = RG.CONST.BOSS_FLOORS.has(floor);
            txt.innerHTML = isBoss
                ? `⚔️ FLOOR ${floor}<br><span style="font-size:16px;color:#ff6060">BOSS FLOOR</span>`
                : `FLOOR ${floor}`;
            el.classList.add('active');
            setTimeout(() => el.classList.remove('active'), 800);
        }

        retryFloor() {
            if (!this.player) return;
            this.player.hp = this.player.maxHP;
            this.player.mp = this.player.maxMP;
            this._loadFloor(this.player.floor);
        }

        showFloorSelect() {
            if (!this.player) return;
            const grid = document.getElementById('floor-select-grid');
            grid.innerHTML = '';
            for (let f = 1; f <= 50; f++) {
                const btn = document.createElement('div');
                const cleared = this.player.floorsCleared.includes(f);
                const unlocked = f === 1 || this.player.floorsCleared.includes(f - 1) || this.player.floorsCleared.includes(f);
                const isBoss   = RG.CONST.BOSS_FLOORS.has(f);
                btn.className = 'floor-btn' +
                    (unlocked ? ' unlocked' : '') +
                    (cleared  ? ' cleared'  : '') +
                    (isBoss   ? ' boss'     : '');
                btn.innerHTML = `<div class="floor-num">${f}</div><div class="floor-icon">${isBoss ? '💀' : cleared ? '✓' : '?'}</div>`;
                if (unlocked) {
                    btn.addEventListener('click', () => {
                        document.getElementById('floor-select-overlay').classList.remove('active');
                        this._loadFloor(f);
                    });
                }
                grid.appendChild(btn);
            }
            document.getElementById('floor-select-overlay').classList.add('active');
        }

        // ===== MAIN LOOP =====

        _startLoop() {
            const loop = (ts) => {
                this._loopId = requestAnimationFrame(loop);
                const dt = Math.min(0.05, (ts - this._lastTimestamp) / 1000);
                this._lastTimestamp = ts;
                this._tick(dt, ts);
            };
            requestAnimationFrame(loop);
        }

        _tick(dt, ts) {
            if (this.state === 'playing') {
                // 1. Process input (one per frame)
                if (!this._turnLock && this.inputQueue.length > 0) {
                    const action = this.inputQueue.shift();
                    this._executeTurn(action);
                }
                // 2. Player real-time tick (regen)
                if (this.player) this.player.tick(dt);
                // 3. Update effects (particles, floats)
                if (this.renderer) this.renderer.update(dt);
                // 4. Auto-potion check
                if (this.player && this.settings.autoPotion) {
                    if (this.player.hp / this.player.maxHP < 0.20 && this.player.potions.hp > 0) {
                        this.player.useHPPotion();
                    }
                }
            }

            // Render game state if on playing/paused screen
            if ((this.state === 'playing' || this.state === 'paused') && this.dungeon && this.player) {
                this.renderer.draw(this.dungeon, this.player, this.camera, this.settings);
            }

            // UI update
            if (this.state === 'playing' && this.uiRenderer) {
                this.uiRenderer.update();
            }

            this._frameCount++;
        }

        _executeTurn(action) {
            if (!this.player || !this.dungeon) return;
            this._turnLock = true;

            let tookTurn = false;

            if (['up','down','left','right'].includes(action)) {
                tookTurn = this._handleMove(action);
            } else if (action === 'wait') {
                tookTurn = true;  // pass turn
            } else if (action.startsWith('skill')) {
                const idx = parseInt(action.replace('skill', ''));
                tookTurn = this._handleSkill(idx);
            }

            if (tookTurn) {
                // Monster turns
                this._runMonsterTurns();

                // Tick cooldowns
                this.player.tickCooldowns();
                // Tick buffs
                this.player.tickBuffs();

                // Increment turn
                this.player.turnCount++;
                RG.EventBus.emit('turn:end', { turn: this.player.turnCount });

                // Auto-collect items
                if (this.settings.autoCollect) this._tryCollectItem();

                // Check for stairs
                this._checkStairs();

                // Update FOV and camera
                this.dungeon.updateFOV(this.player.x, this.player.y);
                this._updateCamera();

                // Check floor clear
                if (this.dungeon.isCleared() && !this._floorCleared) {
                    this._onFloorCleared();
                }
            }

            this._turnLock = false;
        }

        _handleMove(dir) {
            const dx = { left: -1, right: 1, up: 0,  down: 0 }[dir];
            const dy = { left: 0,  right: 0, up: -1, down: 1 }[dir];
            const nx = this.player.x + dx;
            const ny = this.player.y + dy;

            // Check monster at target
            const monster = this.dungeon.getMonsterAt(nx, ny);
            if (monster) {
                const result = RG.Combat.playerAttack(this.player, monster);
                const msg = result.missed
                    ? `Missed ${monster.name}!`
                    : `Hit ${monster.name} for ${result.damage} damage.`;
                if (this.uiRenderer) this.uiRenderer.addLogEntry(msg, result.missed ? 'info' : 'dmg');
                return true;
            }

            // Check chest at target
            const chest = this.dungeon.getChestAt(nx, ny);
            if (chest) {
                this._openChest(chest);
                return true;
            }

            // Move if walkable
            if (this.dungeon.isWalkable(nx, ny)) {
                this.player.x = nx;
                this.player.y = ny;
                return true;
            }
            return false;
        }

        _handleSkill(idx) {
            const skillId = RG.CONST.SKILL_IDS[idx];
            if (!skillId) return false;
            // Find nearest monster for targeted skills
            let target = null;
            const dirs = [{dx:0,dy:-1},{dx:0,dy:1},{dx:-1,dy:0},{dx:1,dy:0}];
            for (const d of dirs) {
                const m = this.dungeon.getMonsterAt(this.player.x + d.dx, this.player.y + d.dy);
                if (m && m.hp > 0) { target = m; break; }
            }
            const result = RG.Combat.useSkill(this.player, skillId, target, this.dungeon);
            if (result.failed) {
                if (this.uiRenderer) this.uiRenderer.addLogEntry(result.reason || 'Cannot use skill.', 'info');
                return false;
            }
            if (this.uiRenderer) {
                const skill = RG.SkillData[skillId];
                if (result.healed)  this.uiRenderer.addLogEntry(`Healed ${result.healed} HP.`, 'heal');
                if (result.damage)  this.uiRenderer.addLogEntry(`${skill.name}: ${result.damage} damage.`, 'dmg');
                if (result.effect === 'evasion') this.uiRenderer.addLogEntry('Evasion active for 3 turns!', 'heal');
                if (result.hits && result.hits.length > 0) this.uiRenderer.addLogEntry(`Arcane Blast hit ${result.hits.length} enemies!`, 'dmg');
            }
            return true;
        }

        _runMonsterTurns() {
            for (const monster of [...this.dungeon.monsters]) {
                if (monster.hp <= 0) continue;
                monster.update(this.dungeon, this.player);
            }
        }

        _handleMonsterAtk(e) {
            if (!e || !e.monster) return;
            if (!this.player || this.player.hp <= 0) return;
            const result = RG.Combat.monsterAttack(e.monster, this.player);
            if (this.uiRenderer) {
                if (result.blocked) {
                    this.uiRenderer.addLogEntry(`Blocked ${e.monster.name}'s attack!`, 'heal');
                } else if (result.evaded) {
                    this.uiRenderer.addLogEntry(`Evaded ${e.monster.name}'s attack!`, 'heal');
                } else {
                    this.uiRenderer.addLogEntry(`${e.monster.name} hit you for ${result.damage}.`, 'dmg');
                }
            }
        }

        _tryCollectItem() {
            const itemRef = this.dungeon.getItemAt(this.player.x, this.player.y);
            if (itemRef) {
                if (this.player.addToInventory(itemRef.item)) {
                    this.dungeon.removeItem(itemRef);
                    RG.EventBus.emit('item:collected', { item: itemRef.item });
                    if (this.uiRenderer) {
                        this.uiRenderer.addLogEntry(`Picked up: ${itemRef.item.name}`, 'loot');
                    }
                }
            }
        }

        _openChest(chest) {
            chest.opened = true;
            this.player.chestsOpened++;
            if (this.player.addToInventory(chest.item)) {
                RG.EventBus.emit('item:collected', { item: chest.item });
                RG.EventBus.emit('chest:opened', { chest });
                if (this.uiRenderer) {
                    this.uiRenderer.addLogEntry(`Opened chest: ${chest.item.name}!`, 'loot');
                }
            }
        }

        _checkStairs() {
            if (!this.dungeon.stairs) return;
            const { x, y } = this.dungeon.stairs;
            if (this.player.x === x && this.player.y === y) {
                this._descendToNextFloor();
            }
        }

        _descendToNextFloor() {
            const nextFloor = this.player.floor + 1;
            if (nextFloor > RG.CONST.TOTAL_FLOORS) {
                this._triggerVictory();
                return;
            }
            // Auto-save before descending
            RG.SaveManager.save(this, this.currentSaveSlot);
            this._loadFloor(nextFloor);
        }

        _triggerVictory() {
            // Ensure floor 50 is marked cleared
            if (!this.player.floorsCleared.includes(this.player.floor)) {
                this.player.onFloorClear(this.player.floor);
                if (this.questManager) this.questManager.onFloorCleared();
                RG.EventBus.emit('floor:cleared', { floor: this.player.floor });
            }
            if (this.achievementManager) this.achievementManager.checkAll();
            RG.SaveManager.save(this, this.currentSaveSlot);
            this.changeState('gameover', { player: this.player, victory: true });
        }

        _onFloorCleared() {
            this._floorCleared = true;
            if (this.questManager) this.questManager.onFloorCleared();
            this.player.onFloorClear(this.player.floor);
            RG.EventBus.emit('floor:cleared', { floor: this.player.floor });
            if (this.uiRenderer) this.uiRenderer.addLogEntry(`Floor ${this.player.floor} cleared! Find the stairs.`, 'system');
        }

        // ===== EVENT HANDLERS =====

        _handleNotification(e) {
            if (!this.uiRenderer) return;
            this.uiRenderer.showNotification(e.type || 'info', e.title, e.desc || '');
        }

        _handleQuestComplete(e) {
            if (!e || !e.quest) return;
            const quest  = e.quest;
            const player = this.player;
            if (player) {
                player.gainXP(quest.rewardXP);
                player.totalQuestsDone++;
                if (quest.rewardRarity !== undefined) {
                    const item = RG.ItemFactory.generate(player.floor, quest.rewardRarity);
                    player.addToInventory(item);
                    RG.EventBus.emit('item:collected', { item });
                }
            }
            if (this.uiRenderer) {
                this.uiRenderer.addLogEntry(`Quest complete: ${quest.title}! +${quest.rewardXP} XP`, 'system');
            }
            RG.EventBus.emit('notification', {
                type: 'quest',
                title: `📋 Quest Complete: ${quest.title}`,
                desc: `+${quest.rewardXP} XP + item reward`
            });
        }

        _handleQuestRepeat(e) {
            if (!e || !e.quest) return;
            const { quest, xp, count } = e;
            if (this.player) this.player.gainXP(xp);
            if (this.uiRenderer) {
                this.uiRenderer.addLogEntry(`Repeatable quest (×${count}): ${quest.title} +${xp} XP`, 'system');
            }
            RG.EventBus.emit('notification', {
                type: 'quest',
                title: `📋 ${quest.title} ×${count}`,
                desc: `+${xp} XP (scaled)`
            });
        }

        _handleMonsterDied(e) {
            if (!e || !e.monster) return;
            const monster = e.monster;
            this.dungeon.removeMonster(monster);

            // Drop loot
            const drops = monster.dropLoot(this.player.floor);
            for (const drop of drops) {
                if (drop.type === 'item') {
                    const pos = { x: monster.x, y: monster.y };
                    this.dungeon.items.push({ x: pos.x, y: pos.y, item: drop.item });
                } else if (drop.type === 'hpPotion') {
                    this.player.potions.hp++;
                    if (this.uiRenderer) this.uiRenderer.addLogEntry('HP Potion dropped!', 'loot');
                } else if (drop.type === 'mpPotion') {
                    this.player.potions.mp++;
                    if (this.uiRenderer) this.uiRenderer.addLogEntry('MP Potion dropped!', 'loot');
                } else if (drop.type === 'gold') {
                    this.player.gold += drop.amount;
                }
            }

            if (monster.isBoss) {
                if (this.uiRenderer) {
                    this.uiRenderer.addLogEntry(`BOSS DEFEATED: ${monster.name}!`, 'boss');
                }
                RG.EventBus.emit('notification', {
                    type: 'achievement',
                    title: `💀 Boss Defeated: ${monster.name}!`,
                    desc: 'Legendary loot awaits...'
                });
            }
        }

        _handlePlayerDied(e) {
            if (!this.player) return;
            this.player.onDeath();
            if (this.uiRenderer) this.uiRenderer.addLogEntry('You have been slain!', 'boss');
            setTimeout(() => {
                this.changeState('gameover', { player: this.player });
            }, 500);
        }

        _handleBossPhase(e) {
            if (!e) return;
            const phaseDef = e.phaseDef;
            if (this.uiRenderer) {
                this.uiRenderer.addLogEntry(`⚠️ ${phaseDef.name}`, 'boss');
                this.uiRenderer.addLogEntry(phaseDef.description, 'boss');
            }
            RG.EventBus.emit('notification', {
                type: 'info',
                title: `⚠️ ${phaseDef.name}`,
                desc: phaseDef.description
            });
        }

        _handleSkillUnlock(e) {
            const skill = RG.SkillData[e.skillId];
            if (!skill) return;
            RG.EventBus.emit('notification', {
                type: 'level-up',
                title: `🔓 Skill Unlocked: ${skill.name}`,
                desc: skill.description
            });
            if (this.uiRenderer) this.uiRenderer.addLogEntry(`Skill unlocked: ${skill.name}!`, 'system');
        }

        _handleLevelUp(e) {
            if (!e) return;
            if (this.uiRenderer) {
                this.uiRenderer.addLogEntry(`Level up! Now level ${e.level}. ${RG.CONST.STAT_POINTS_PER_LEVEL} stat points available.`, 'system');
            }
            RG.EventBus.emit('notification', {
                type: 'level-up',
                title: `⬆️ Level Up! You are now level ${e.level}`,
                desc: `${RG.CONST.STAT_POINTS_PER_LEVEL} stat points to allocate.`
            });
        }

        // ===== SHOP =====

        openShop() {
            const overlay = document.getElementById('shop-overlay');
            if (!overlay) return;
            this._buildShopUI();
            overlay.classList.add('active');
            this._switchShopTab('items');
        }

        closeShop() {
            const overlay = document.getElementById('shop-overlay');
            if (overlay) overlay.classList.remove('active');
        }

        _switchShopTab(tab) {
            document.querySelectorAll('.shop-tab').forEach(btn => {
                btn.classList.toggle('active', btn.dataset.shopTab === tab);
            });
            document.querySelectorAll('.shop-tab-content').forEach(content => {
                content.classList.toggle('active', content.id === `shop-content-${tab}`);
            });
            if (tab === 'offers') this._buildOffersUI();
            if (tab === 'redeem') this._bindRedeemUI();
        }

        _buildShopUI() {
            const floor = this.player ? this.player.floor : 1;
            document.getElementById('shop-gold-val').textContent = this.player ? this.player.gold : 0;

            // Build items grid
            const grid = document.getElementById('shop-items-grid');
            if (grid) {
                grid.innerHTML = '';
                for (const shopItem of RG.CONST.SHOP_ITEMS) {
                    const price = RG.CONST.shopItemPrice(shopItem, floor);
                    const canAfford = this.player && this.player.gold >= price;
                    const div = document.createElement('div');
                    div.className = 'shop-item' + (canAfford ? '' : ' cant-afford');
                    div.innerHTML = `
                        <span class="shop-item-emoji">${shopItem.emoji}</span>
                        <div class="shop-item-info">
                            <div class="shop-item-name">${shopItem.name}</div>
                            <div class="shop-item-desc">${shopItem.desc}</div>
                        </div>
                        <button class="shop-buy-btn${canAfford ? '' : ' disabled'}" data-id="${shopItem.id}" data-price="${price}">
                            💰 ${price}g
                        </button>`;
                    grid.appendChild(div);
                }
                grid.querySelectorAll('.shop-buy-btn:not(.disabled)').forEach(btn => {
                    btn.addEventListener('click', () => {
                        this.buyShopItem(btn.dataset.id, parseInt(btn.dataset.price));
                    });
                });
            }

            // Bind tab buttons
            document.querySelectorAll('.shop-tab').forEach(btn => {
                btn.onclick = () => this._switchShopTab(btn.dataset.shopTab);
            });

            // Bind close button
            const closeBtn = document.getElementById('btn-shop-close');
            if (closeBtn) closeBtn.onclick = () => this.closeShop();
        }

        _buildOffersUI() {
            const container = document.getElementById('shop-offers-grid');
            if (!container || container.dataset.built) return;
            container.dataset.built = '1';

            container.innerHTML = `
                <div class="offer-card">
                    <div class="offer-header">
                        <span class="offer-icon">⭐</span>
                        <div class="offer-title-wrap">
                            <div class="offer-name">Full Mythic Armor Set</div>
                            <div class="offer-price">$19.99</div>
                        </div>
                    </div>
                    <div class="offer-desc">Complete armor: Helmet, Armor, Gloves, Pants, Boots — all Mythic rarity with maximum stats.</div>
                    <div class="offer-form">
                        <input type="text" class="offer-input" id="offer-name-set" placeholder="Your Name" autocomplete="off">
                        <input type="text" class="offer-input" id="offer-char-set" placeholder="Character Name" autocomplete="off">
                        <input type="email" class="offer-input" id="offer-email-set" placeholder="Your Email" autocomplete="off">
                        <button class="offer-btn" id="offer-submit-set">Request Purchase →</button>
                    </div>
                </div>
                <div class="offer-card">
                    <div class="offer-header">
                        <span class="offer-icon">⚔️</span>
                        <div class="offer-title-wrap">
                            <div class="offer-name">Mythic Weapon</div>
                            <div class="offer-price">$4.99</div>
                        </div>
                    </div>
                    <div class="offer-desc">A single Mythic-rarity weapon with maximum damage and stat bonuses.</div>
                    <div class="offer-form">
                        <input type="text" class="offer-input" id="offer-name-wpn" placeholder="Your Name" autocomplete="off">
                        <input type="text" class="offer-input" id="offer-char-wpn" placeholder="Character Name" autocomplete="off">
                        <input type="email" class="offer-input" id="offer-email-wpn" placeholder="Your Email" autocomplete="off">
                        <button class="offer-btn" id="offer-submit-wpn">Request Purchase →</button>
                    </div>
                </div>`;

            document.getElementById('offer-submit-set').addEventListener('click', () => {
                const name  = document.getElementById('offer-name-set').value.trim();
                const char  = document.getElementById('offer-char-set').value.trim();
                const email = document.getElementById('offer-email-set').value.trim();
                if (!name || !char || !email) { alert('Please fill in all fields.'); return; }
                const subject = encodeURIComponent('Purchase Request: Full Mythic Armor Set ($19.99)');
                const body = encodeURIComponent(`Name: ${name}\nCharacter Name: ${char}\nEmail: ${email}\n\nOffer: Full Mythic Armor Set - $19.99\n\nPlease reply with my voucher code.`);
                window.location.href = `mailto:jeiel0969@gmail.com?subject=${subject}&body=${body}`;
            });

            document.getElementById('offer-submit-wpn').addEventListener('click', () => {
                const name  = document.getElementById('offer-name-wpn').value.trim();
                const char  = document.getElementById('offer-char-wpn').value.trim();
                const email = document.getElementById('offer-email-wpn').value.trim();
                if (!name || !char || !email) { alert('Please fill in all fields.'); return; }
                const subject = encodeURIComponent('Purchase Request: Mythic Weapon ($4.99)');
                const body = encodeURIComponent(`Name: ${name}\nCharacter Name: ${char}\nEmail: ${email}\n\nOffer: Mythic Weapon - $4.99\n\nPlease reply with my voucher code.`);
                window.location.href = `mailto:jeiel0969@gmail.com?subject=${subject}&body=${body}`;
            });
        }

        _bindRedeemUI() {
            const input  = document.getElementById('voucher-input');
            const btn    = document.getElementById('btn-redeem-code');
            const msgEl  = document.getElementById('redeem-msg');
            if (!input || !btn || btn.dataset.bound) return;
            btn.dataset.bound = '1';

            input.addEventListener('input', () => { input.value = input.value.toUpperCase(); });

            btn.addEventListener('click', () => {
                const code = input.value.trim().toUpperCase();
                if (!code) { msgEl.textContent = 'Please enter a code.'; msgEl.style.color = 'var(--red)'; return; }
                if (!RG.VoucherData) { msgEl.textContent = 'Voucher system unavailable.'; msgEl.style.color = 'var(--red)'; return; }
                const result = RG.VoucherData.redeem(code);
                if (result.success) {
                    this._grantPremiumReward(result.type);
                    msgEl.textContent = result.type === 'mythic_set'
                        ? '✅ Full Mythic Armor Set added to your inventory!'
                        : '✅ Mythic Weapon added to your inventory!';
                    msgEl.style.color = 'var(--green)';
                    input.value = '';
                } else {
                    msgEl.textContent = '❌ ' + result.msg;
                    msgEl.style.color = 'var(--red)';
                }
            });
        }

        _grantPremiumReward(type) {
            if (!this.player || !RG.ItemFactory) return;
            const floor = Math.max(40, this.player.floor);
            if (type === 'mythic_set') {
                const armorSlots = ['helmet', 'armor', 'gloves', 'pants', 'boots'];
                for (const slot of armorSlots) {
                    const item = RG.ItemFactory.generateForSlot(floor, slot, 5);
                    this.player.addToInventory(item);
                }
                if (this.uiRenderer) {
                    this.uiRenderer.addLogEntry('Mythic Armor Set redeemed! (5 pieces)', 'loot');
                    RG.EventBus.emit('notification', { type: 'loot', title: '🎁 Mythic Set Redeemed!', desc: '5 Mythic armor pieces added to inventory.' });
                }
            } else if (type === 'mythic_weapon') {
                const item = RG.ItemFactory.generateForSlot(floor, 'mainWeapon', 5);
                this.player.addToInventory(item);
                if (this.uiRenderer) {
                    this.uiRenderer.addLogEntry('Mythic Weapon redeemed!', 'loot');
                    RG.EventBus.emit('notification', { type: 'loot', title: '🎁 Mythic Weapon Redeemed!', desc: 'A Mythic weapon added to inventory.' });
                }
            }
            // Immediately refresh inventory UI so items appear without tab switch
            if (this.uiRenderer) this.uiRenderer.updateInventory();
        }

        buyShopItem(shopItemId, price) {
            if (!this.player) return;
            if (this.player.gold < price) return;
            const def = RG.CONST.SHOP_ITEMS.find(s => s.id === shopItemId);
            if (!def) return;
            this.player.gold -= price;
            if (def.type === 'hpPotion') {
                this.player.potions.hp++;
                if (this.uiRenderer) this.uiRenderer.addLogEntry(`Bought ${def.name} for ${price}g.`, 'loot');
            } else if (def.type === 'hpElixir') {
                this.player.potions.hpElixir++;
                if (this.uiRenderer) this.uiRenderer.addLogEntry(`Bought ${def.name} for ${price}g.`, 'loot');
            } else if (def.type === 'mpPotion') {
                this.player.potions.mp++;
                if (this.uiRenderer) this.uiRenderer.addLogEntry(`Bought ${def.name} for ${price}g.`, 'loot');
            } else if (def.type === 'buff') {
                this.player.applyBuff(def.buffType, def.buffValue, def.buffTurns);
                if (this.uiRenderer) this.uiRenderer.addLogEntry(`Used ${def.name}: active for ${def.buffTurns} turns.`, 'heal');
            }
            this._buildShopUI();
        }

        _updateCamera() {
            if (!this.player || !this.dungeon) return;
            const ts   = this.settings.tileSize || RG.CONST.TILE_SIZE;
            const cols = Math.ceil((this.renderer ? this.renderer.canvas.width  : 800) / ts);
            const rows = Math.ceil((this.renderer ? this.renderer.canvas.height : 600) / ts);
            this.camera.x = RG.Utils.clamp(this.player.x - Math.floor(cols / 2), 0, this.dungeon.width  - cols);
            this.camera.y = RG.Utils.clamp(this.player.y - Math.floor(rows / 2), 0, this.dungeon.height - rows);
        }

        _postLoadRefresh() {
            if (this.uiRenderer) {
                this.uiRenderer.updateStats();
                this.uiRenderer.updateInventory();
                this.uiRenderer.updateQuests();
                this.uiRenderer.updateAchievements();
                this.achievementManager.checkAll();
            }
        }

        // ===== KEYBOARD INPUT =====

        _onKeyDown(e) {
            // F11 fullscreen — always works regardless of state
            if (e.key === 'F11') { e.preventDefault(); this._toggleFullscreen(); return; }

            // Never intercept while user is typing in an input/textarea/select
            const tag = e.target.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

            // Escape: resume from pause, close overlays, or close item panel
            if (e.key === 'Escape') {
                e.preventDefault();
                // Pause overlay → resume game
                if (this.state === 'paused') { this.changeState('playing'); return; }
                // Any other overlay → close it
                const overlay = document.querySelector('.overlay.active');
                if (overlay) { overlay.classList.remove('active'); return; }
                // Item detail panel → close it
                const itemPanel = document.getElementById('item-detail-panel');
                if (itemPanel && itemPanel.classList.contains('visible')) {
                    itemPanel.classList.remove('visible'); return;
                }
                // Playing state → open pause
                if (this.state === 'playing') { this.changeState('paused'); return; }
            }

            // Block all game hotkeys while any overlay is open
            if (document.querySelector('.overlay.active')) return;

            const key = e.key;
            if (this.state === 'playing') {
                const moveMap = {
                    ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
                    w: 'up', s: 'down', a: 'left', d: 'right',
                    W: 'up', S: 'down', A: 'left', D: 'right'
                };
                if (moveMap[key]) {
                    e.preventDefault();
                    this.inputQueue.push(moveMap[key]);
                    this._updateCamera();
                    return;
                }
                const skillMap = { '1': 'skill0', '2': 'skill1', '3': 'skill2', '4': 'skill3' };
                if (skillMap[key]) { e.preventDefault(); this.inputQueue.push(skillMap[key]); return; }

                if (key === ' ') { e.preventDefault(); this.inputQueue.push('wait'); return; }
                if (key === 'h' || key === 'H') { e.preventDefault(); this.player.useHPPotion(); return; }
                if (key === 'e' || key === 'E') { e.preventDefault(); this.player.useHPElixir(); return; }
                if (key === 'm' || key === 'M') { e.preventDefault(); this.player.useMPPotion(); return; }

                // Panel shortcuts
                if (key === 'i' || key === 'I') { if (this.uiRenderer) this.uiRenderer.switchPanel('inv-panel'); return; }
                if (key === 'q' || key === 'Q') { if (this.uiRenderer) this.uiRenderer.switchPanel('quest-panel'); return; }
                if (key === 't' || key === 'T') { if (this.uiRenderer) this.uiRenderer.switchPanel('ach-panel'); return; }
                if (key === 'f' || key === 'F') { this.showFloorSelect(); return; }
                if (key === 'b' || key === 'B') { this.openShop(); return; }
                if (key === 'p' || key === 'P') { if (this.uiRenderer) this.uiRenderer.switchPanel('stats-panel'); return; }
            }
        }
    }

    RG.Game = Game;
})(window.RG);
