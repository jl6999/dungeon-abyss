(function(RG) {
    class UIRenderer {
        constructor(game) {
            this.game    = game;
            this._frameCount = 0;
            this._logEntries = [];
            this._lastHP = -1;
            this._lastMP = -1;
            this._lastXP = -1;
            this._lastGold = -1;
            this._activePanel = 'combat-log';
            this._dragSrcIdx  = null;
            this._dragSrcSlot = null;  // equipment slot name when dragging from equipment
            this._invDirty    = true;

            // Multi-select inventory
            this._selectedItems = new Set();

            this._docClickHandler = (e) => {
                const panel = document.getElementById('item-detail-panel');
                if (!panel || !panel.classList.contains('visible')) return;
                if (!panel.contains(e.target) &&
                    !e.target.closest('.inv-slot') &&
                    !e.target.closest('.equip-slot') &&
                    e.target.id !== 'item-panel-close') {
                    this.hideItemPanel();
                }
            };
            document.addEventListener('click', this._docClickHandler);

            this._onInvDirty = () => { this._invDirty = true; };
            RG.EventBus.on('item:collected',    this._onInvDirty);
            RG.EventBus.on('player:equipped',   this._onInvDirty);
            RG.EventBus.on('player:unequipped', this._onInvDirty);
            RG.EventBus.on('player:healed',     this._onInvDirty);
            RG.EventBus.on('player:mpRestored', this._onInvDirty);

            // Tab switching
            document.getElementById('game-right').addEventListener('click', (e) => {
                const tab = e.target.closest('.panel-tab');
                if (tab && tab.dataset.panel) this.switchPanel(tab.dataset.panel);
            });

            // Stat allocation buttons
            document.getElementById('stats-panel').addEventListener('click', (e) => {
                const btn = e.target.closest('.stat-alloc-btn');
                if (!btn || !this.game.player) return;
                if (this.game.player.allocateStat(btn.dataset.stat)) this.updateStats();
            });

            // Potion quick-use
            const bindPot = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); };
            bindPot('quick-hp-pot',    () => this.game.player && this.game.player.useHPPotion());
            bindPot('quick-hp-elixir', () => this.game.player && this.game.player.useHPElixir());
            bindPot('quick-mp-pot',    () => this.game.player && this.game.player.useMPPotion());
            bindPot('inv-hp-pot',      () => this.game.player && this.game.player.useHPPotion());
            bindPot('inv-hp-elixir',   () => this.game.player && this.game.player.useHPElixir());
            bindPot('inv-mp-pot',      () => this.game.player && this.game.player.useMPPotion());

            // Shop button
            const shopBtn = document.getElementById('btn-open-shop');
            if (shopBtn) shopBtn.addEventListener('click', () => this.game.openShop());

            // Item detail panel close
            const panelClose = document.getElementById('item-panel-close');
            if (panelClose) panelClose.addEventListener('click', (e) => { e.stopPropagation(); this.hideItemPanel(); });

            // Inventory: click to show panel, shift/ctrl+click to multi-select, dblclick to equip
            const invGrid = document.getElementById('inventory-grid');
            invGrid.addEventListener('click', e => {
                const slot = e.target.closest('.inv-slot');
                if (!slot || slot.dataset.idx === undefined) return;
                const idx  = parseInt(slot.dataset.idx);
                const item = this.game.player && this.game.player.inventory[idx];

                if (e.shiftKey || e.ctrlKey || e.metaKey) {
                    // Toggle multi-select
                    if (item) {
                        if (this._selectedItems.has(idx)) this._selectedItems.delete(idx);
                        else this._selectedItems.add(idx);
                        this._updateMultiSelectUI();
                        this._refreshInventoryClasses();
                    }
                } else {
                    if (item) this.showItemPanel(item, 'inventory', idx, e);
                    else this.hideItemPanel();
                }
            });
            invGrid.addEventListener('dblclick', e => {
                const slot = e.target.closest('.inv-slot');
                if (!slot || slot.dataset.idx === undefined) return;
                this._equipFromInventory(parseInt(slot.dataset.idx));
            });
            invGrid.addEventListener('dragstart', e => {
                const slot = e.target.closest('.inv-slot');
                if (!slot || slot.dataset.idx === undefined) return;
                const idx = parseInt(slot.dataset.idx);
                if (this.game.player && this.game.player.inventory[idx]) {
                    this._dragSrcIdx  = idx;
                    this._dragSrcSlot = null;
                    e.dataTransfer.effectAllowed = 'move';
                    slot.classList.add('dragging');
                }
            });
            invGrid.addEventListener('dragend', e => {
                this._dragSrcIdx  = null;
                this._dragSrcSlot = null;
                document.querySelectorAll('.dragging, .drag-over').forEach(el => el.classList.remove('dragging', 'drag-over'));
            });
            invGrid.addEventListener('dragover', e => {
                // Accept drops from inventory slots OR from equipment slots
                if (this._dragSrcSlot !== null) { e.preventDefault(); return; }
                const slot = e.target.closest('.inv-slot');
                if (slot) { e.preventDefault(); slot.classList.add('drag-over'); }
            });
            invGrid.addEventListener('dragleave', e => {
                const slot = e.target.closest('.inv-slot');
                if (slot) slot.classList.remove('drag-over');
            });
            invGrid.addEventListener('drop', e => {
                e.preventDefault();
                document.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
                // Drag FROM equipment slot → unequip into inventory
                if (this._dragSrcSlot !== null) {
                    const player = this.game.player;
                    if (player) {
                        const item = player.equipment[this._dragSrcSlot];
                        if (item && player.unequip(this._dragSrcSlot)) {
                            this.updateInventory();
                            this.addLogEntry(`Unequipped: ${item.name}`, 'info');
                            this.hideItemPanel();
                        }
                    }
                    this._dragSrcSlot = null;
                    return;
                }
                // Drag FROM inventory slot → swap positions
                const slot = e.target.closest('.inv-slot');
                if (!slot || slot.dataset.idx === undefined || this._dragSrcIdx === null) return;
                const destIdx = parseInt(slot.dataset.idx);
                if (destIdx !== this._dragSrcIdx) this._swapInventory(this._dragSrcIdx, destIdx);
                this._dragSrcIdx = null;
            });

            // Multi-select buttons
            const btnSellSel  = document.getElementById('btn-sell-selected');
            const btnSelectAll = document.getElementById('btn-select-all');
            const btnClearSel  = document.getElementById('btn-clear-selection');
            if (btnSellSel)   btnSellSel.addEventListener('click',  () => this.sellSelected());
            if (btnSelectAll) btnSelectAll.addEventListener('click', () => this._selectAll());
            if (btnClearSel)  btnClearSel.addEventListener('click',  () => { this._selectedItems.clear(); this._updateMultiSelectUI(); this._refreshInventoryClasses(); });

            // Equipment slots
            const eqSlots = document.getElementById('equipment-slots');
            eqSlots.addEventListener('click', e => {
                const slot = e.target.closest('.equip-slot');
                if (!slot || !slot.dataset.slot) return;
                const item = this.game.player && this.game.player.equipment[slot.dataset.slot];
                if (item) this.showItemPanel(item, 'equipped', slot.dataset.slot, e);
            });
            eqSlots.addEventListener('dblclick', e => {
                const slot = e.target.closest('.equip-slot');
                if (!slot || !slot.dataset.slot) return;
                const player = this.game.player;
                if (!player) return;
                const item = player.equipment[slot.dataset.slot];
                if (item && player.unequip(slot.dataset.slot)) {
                    this.updateInventory();
                    this.addLogEntry(`Unequipped: ${item.name}`, 'info');
                    this.hideItemPanel();
                }
            });
            eqSlots.addEventListener('dragstart', e => {
                const slot = e.target.closest('.equip-slot');
                if (!slot || !slot.dataset.slot) return;
                const player = this.game.player;
                if (player && player.equipment[slot.dataset.slot]) {
                    this._dragSrcSlot = slot.dataset.slot;
                    this._dragSrcIdx  = null;
                    e.dataTransfer.effectAllowed = 'move';
                    slot.classList.add('dragging');
                }
            });
            eqSlots.addEventListener('dragend', e => {
                this._dragSrcSlot = null;
                document.querySelectorAll('.dragging, .drag-over').forEach(el => el.classList.remove('dragging', 'drag-over'));
            });
            eqSlots.addEventListener('dragover', e => {
                const slot = e.target.closest('.equip-slot');
                if (!slot) return;
                // Inventory → equipment: only if slot types match
                if (this._dragSrcIdx !== null && this.game.player) {
                    const item = this.game.player.inventory[this._dragSrcIdx];
                    if (item && item.slot === slot.dataset.slot) {
                        e.preventDefault();
                        slot.classList.add('drag-over');
                    }
                }
            });
            eqSlots.addEventListener('dragleave', e => {
                const slot = e.target.closest('.equip-slot');
                if (slot) slot.classList.remove('drag-over');
            });
            eqSlots.addEventListener('drop', e => {
                const slot = e.target.closest('.equip-slot');
                if (!slot || !slot.dataset.slot || this._dragSrcIdx === null) return;
                const item = this.game.player && this.game.player.inventory[this._dragSrcIdx];
                if (item && item.slot === slot.dataset.slot) {
                    this.game.player.equip(item);
                    this.updateInventory();
                    this.addLogEntry(`Equipped: ${item.name}`, 'loot');
                    this.hideItemPanel();
                }
                slot.classList.remove('drag-over');
                this._dragSrcIdx = null;
            });
        }

        // --- Multi-select helpers ---
        _selectAll() {
            const player = this.game.player;
            if (!player) return;
            player.inventory.forEach((item, i) => { if (item) this._selectedItems.add(i); });
            this._updateMultiSelectUI();
            this._refreshInventoryClasses();
        }

        _updateMultiSelectUI() {
            const bar = document.getElementById('inv-multi-bar');
            if (!bar) return;
            const count = this._selectedItems.size;
            if (count === 0) {
                bar.style.display = 'none';
                return;
            }
            bar.style.display = 'flex';
            const player  = this.game.player;
            let totalGold = 0;
            if (player) {
                for (const idx of this._selectedItems) {
                    const item = player.inventory[idx];
                    if (item) totalGold += item.getSellValue();
                }
            }
            const countEl = document.getElementById('inv-select-count');
            if (countEl) countEl.textContent = `${count} selected · 💰${totalGold}g`;
        }

        _refreshInventoryClasses() {
            const slots = document.querySelectorAll('.inv-slot[data-idx]');
            slots.forEach(slot => {
                const idx = parseInt(slot.dataset.idx);
                slot.classList.toggle('selected', this._selectedItems.has(idx));
            });
        }

        sellSelected() {
            const player = this.game.player;
            if (!player || this._selectedItems.size === 0) return;
            const indices  = Array.from(this._selectedItems).sort((a, b) => b - a);
            let totalGold  = 0;
            let count      = 0;
            for (const idx of indices) {
                const item = player.inventory[idx];
                if (item) {
                    totalGold += item.getSellValue();
                    player.inventory.splice(idx, 1);
                    count++;
                }
            }
            player.gold += totalGold;
            this._selectedItems.clear();
            this._updateMultiSelectUI();
            this.addLogEntry(`Sold ${count} item${count !== 1 ? 's' : ''} for ${totalGold}g.`, 'loot');
            this.updateInventory();
            this.hideItemPanel();
        }

        // --- Item panel ---
        _equipFromInventory(idx) {
            const player = this.game.player;
            if (!player) return;
            const item = player.inventory[idx];
            if (!item) return;
            if (player.equip(item)) {
                this.updateInventory();
                this.addLogEntry(`Equipped: ${item.name}`, 'loot');
                this.hideItemPanel();
            }
        }

        _swapInventory(a, b) {
            const inv = this.game.player.inventory;
            const temp = inv[a];
            inv[a] = inv[b] !== undefined ? inv[b] : undefined;
            inv[b] = temp;
            this.game.player.inventory = inv.filter(x => x !== undefined);
            this.updateInventory();
        }

        showItemPanel(item, source, sourceKey, event) {
            const panel = document.getElementById('item-detail-panel');
            if (!panel) return;

            // Position panel vertically near the clicked element, clamped to viewport
            if (event) {
                const estimatedH = 360;
                const vpH = window.innerHeight;
                let top = event.clientY - 20;
                if (top + estimatedH > vpH - 8) top = vpH - estimatedH - 8;
                if (top < 8) top = 8;
                panel.style.top = top + 'px';
            }

            document.getElementById('item-panel-name').textContent = item.name;
            document.getElementById('item-panel-name').style.color = item.getRarityColor();
            document.getElementById('item-panel-meta').textContent =
                `${item.getSlotLabel()} · ${item.getRarityName()} · Floor ${item.floorFound}`;

            const statLabels = {
                str: 'STR', def: 'DEF', vit: 'VIT', ene: 'ENE',
                damage: 'Damage', armor: 'Armor', hp: 'HP',
                // Legacy labels for old saves
                agi: 'DEF (legacy)', attackSpeed: 'Atk Speed (legacy)'
            };
            document.getElementById('item-panel-stats').innerHTML = item.stats.map(s => {
                const val = (typeof s.value === 'number' && s.value % 1 !== 0) ? s.value.toFixed(2) : s.value;
                return `<div class="item-panel-stat"><span>${statLabels[s.key] || s.key}</span><span class="istat-val">+${val}</span></div>`;
            }).join('');

            const actions  = document.getElementById('item-panel-actions');
            const sellVal  = item.getSellValue();
            actions.innerHTML = '';

            if (source === 'inventory') {
                const btnEquip = document.createElement('button');
                btnEquip.className = 'item-panel-btn equip';
                btnEquip.textContent = 'Equip';
                btnEquip.onclick = () => {
                    const idx = this.game.player.inventory.indexOf(item);
                    if (idx !== -1) this._equipFromInventory(idx);
                };

                const btnSell = document.createElement('button');
                btnSell.className = 'item-panel-btn sell';
                btnSell.textContent = `Sell 💰${sellVal}g`;
                btnSell.onclick = () => {
                    const player = this.game.player;
                    const idx = player.inventory.indexOf(item);
                    if (idx !== -1) {
                        player.inventory.splice(idx, 1);
                        player.gold += sellVal;
                        this._selectedItems.delete(idx);
                        this.addLogEntry(`Sold ${item.name} for ${sellVal}g.`, 'loot');
                        this.updateInventory();
                        this.hideItemPanel();
                    }
                };

                const btnDrop = document.createElement('button');
                btnDrop.className = 'item-panel-btn drop';
                btnDrop.textContent = 'Drop';
                btnDrop.onclick = () => {
                    const player = this.game.player;
                    const idx = player.inventory.indexOf(item);
                    if (idx !== -1) {
                        player.inventory.splice(idx, 1);
                        if (this.game.dungeon) {
                            this.game.dungeon.items.push({ x: player.x, y: player.y, item });
                        }
                        this.addLogEntry(`Dropped ${item.name}.`, 'info');
                        this.updateInventory();
                        this.hideItemPanel();
                    }
                };

                actions.appendChild(btnEquip);
                actions.appendChild(btnSell);
                actions.appendChild(btnDrop);

            } else if (source === 'equipped') {
                const btnUnequip = document.createElement('button');
                btnUnequip.className = 'item-panel-btn equip';
                btnUnequip.textContent = 'Unequip';
                btnUnequip.onclick = () => {
                    if (this.game.player.unequip(sourceKey)) {
                        this.updateInventory();
                        this.addLogEntry(`Unequipped ${item.name}.`, 'info');
                        this.hideItemPanel();
                    }
                };

                const btnSell = document.createElement('button');
                btnSell.className = 'item-panel-btn sell';
                btnSell.textContent = `Sell 💰${sellVal}g`;
                btnSell.onclick = () => {
                    const player = this.game.player;
                    if (player.equipment[sourceKey] === item) {
                        player.equipment[sourceKey] = null;
                        player.gold += sellVal;
                        player.recalculate();
                        this.addLogEntry(`Sold ${item.name} for ${sellVal}g.`, 'loot');
                        this.updateInventory();
                        this.hideItemPanel();
                    }
                };

                actions.appendChild(btnUnequip);
                actions.appendChild(btnSell);
            }

            panel.classList.add('visible');
        }

        hideItemPanel() {
            const panel = document.getElementById('item-detail-panel');
            if (panel) panel.classList.remove('visible');
        }

        switchPanel(panelId) {
            document.querySelectorAll('.panel-tab').forEach(t => t.classList.remove('active'));
            document.querySelectorAll('.panel-content').forEach(p => p.classList.remove('active'));
            const tab   = document.querySelector(`.panel-tab[data-panel="${panelId}"]`);
            const panel = document.getElementById(panelId);
            if (tab)   tab.classList.add('active');
            if (panel) panel.classList.add('active');
            this._activePanel = panelId;
            if (panelId === 'inv-panel')    { this._invDirty = true; this.updateInventory(); }
            if (panelId === 'quest-panel')  this.updateQuests();
            if (panelId === 'ach-panel')    this.updateAchievements();
            if (panelId === 'stats-panel')  this.updateStats();
        }

        update() {
            const player = this.game.player;
            if (!player) return;
            this._frameCount++;
            this.updateHUD(player);
            this.updateSkillBar(player);
            if (this._frameCount % 6 === 0) {
                if (this._activePanel === 'stats-panel') { this.updateStats(); }
                if (this._activePanel === 'inv-panel' && this._invDirty) this.updateInventory();
                if (this._activePanel === 'quest-panel') this.updateQuests();
                if (this._activePanel === 'ach-panel')   this.updateAchievements();
                this.updateBossBar();
                this.updateBottomBar(player);
            }
        }

        updateHUD(player) {
            if (this._lastHP !== player.hp) {
                this._lastHP = player.hp;
                const hpPct = Math.max(0, Math.min(100, (player.hp / player.maxHP) * 100));
                document.getElementById('bar-hp').style.width = hpPct + '%';
                document.getElementById('bar-hp-val').textContent = `${Math.ceil(player.hp)}/${player.maxHP}`;
            }
            if (this._lastMP !== player.mp) {
                this._lastMP = player.mp;
                const mpPct = Math.max(0, Math.min(100, (player.mp / player.maxMP) * 100));
                document.getElementById('bar-mp').style.width = mpPct + '%';
                document.getElementById('bar-mp-val').textContent = `${Math.ceil(player.mp)}/${player.maxMP}`;
            }
            const xpPct = Math.max(0, Math.min(100, (player.xp / player.xpNext) * 100));
            if (Math.abs(xpPct - this._lastXP) > 0.5) {
                this._lastXP = xpPct;
                document.getElementById('bar-xp').style.width = xpPct + '%';
                document.getElementById('bar-xp-val').textContent = `Lv ${player.level}`;
                document.getElementById('hud-level-num').textContent = player.level;
            }
            document.getElementById('hud-floor').textContent = `Floor ${player.floor}`;
            document.getElementById('hp-pot-count').textContent = player.potions.hp;
            document.getElementById('hp-elixir-count').textContent = player.potions.hpElixir || 0;
            document.getElementById('mp-pot-count').textContent = player.potions.mp;
            if (this._lastGold !== player.gold) {
                this._lastGold = player.gold;
                const el = document.getElementById('hud-gold-val');
                if (el) el.textContent = player.gold;
            }
        }

        updateSkillBar(player) {
            const skillIds = ['powerStrike', 'evasionRoll', 'heal', 'arcaneBlast'];
            for (let i = 0; i < 4; i++) {
                const el = document.getElementById(`skill-${i}`);
                if (!el) continue;
                const id       = skillIds[i];
                const skill    = RG.SkillData[id];
                const unlocked = player.skills.includes(id);
                const cd       = player.skillCooldowns[id] || 0;
                const noMP     = skill && player.mp < skill.mpCost;
                el.classList.toggle('disabled',    !unlocked);
                el.classList.toggle('on-cooldown', unlocked && cd > 0);
                el.classList.toggle('no-mp',       unlocked && cd === 0 && noMP);
                const existingOv = el.querySelector('.skill-cooldown-overlay');
                if (existingOv) existingOv.remove();
                if (unlocked && cd > 0) {
                    const ov = document.createElement('div');
                    ov.className = 'skill-cooldown-overlay';
                    ov.textContent = cd;
                    el.appendChild(ov);
                }
            }
        }

        updateStats() {
            const player = this.game.player;
            if (!player) return;
            // Combat stats (AGI/AtkSpd/Crit removed; DEF/Block added)
            const el = (id) => document.getElementById(id);
            if (el('stat-damage'))  el('stat-damage').textContent  = player.damage;
            if (el('stat-armor'))   el('stat-armor').textContent   = player.armor;
            if (el('stat-block'))   el('stat-block').textContent   = Math.floor(player.blockChance * 100) + '%';
            // Primary stat allocations (DEF replaces AGI)
            if (el('stat-str'))     el('stat-str').textContent     = player.allocated.str;
            if (el('stat-def'))     el('stat-def').textContent     = player.allocated.def;
            if (el('stat-vit'))     el('stat-vit').textContent     = player.allocated.vit;
            if (el('stat-ene'))     el('stat-ene').textContent     = player.allocated.ene;
            if (el('stat-maxhp'))   el('stat-maxhp').textContent   = player.maxHP;
            if (el('stat-maxmp'))   el('stat-maxmp').textContent   = player.maxMP;
            if (el('stat-hpregen')) el('stat-hpregen').textContent = player.hpRegen.toFixed(2) + '/s';
            if (el('stat-kills'))   el('stat-kills').textContent   = player.totalKills;
            if (el('stat-floors'))  el('stat-floors').textContent  = player.floorsCleared.length;
            if (el('stat-totaldmg')) el('stat-totaldmg').textContent = RG.Utils.formatNum(player.totalDamageDealt);

            const wrap = document.getElementById('stat-points-wrap');
            if (wrap) {
                if (player.statPoints > 0) {
                    wrap.style.display = 'block';
                    const lbl = document.getElementById('stat-points-label');
                    if (lbl) lbl.textContent = `${player.statPoints} Stat Point${player.statPoints !== 1 ? 's' : ''} Available!`;
                    document.querySelectorAll('.stat-alloc-btn').forEach(b => b.disabled = false);
                } else {
                    wrap.style.display = 'none';
                    document.querySelectorAll('.stat-alloc-btn').forEach(b => b.disabled = true);
                }
            }

            const buffList = document.getElementById('stat-buff-list');
            if (buffList) {
                if (player.buffs.length === 0) {
                    buffList.innerHTML = '<div style="color:var(--text-dim);font-size:11px">No active buffs</div>';
                } else {
                    buffList.innerHTML = player.buffs.map(b =>
                        `<div class="buff-row"><span class="buff-type">${b.type}</span><span class="buff-val">+${typeof b.value === 'number' && b.value < 1 ? b.value.toFixed(2) : b.value}</span><span class="buff-turns">${b.turnsLeft}t</span></div>`
                    ).join('');
                }
            }
        }

        updateInventory() {
            const player = this.game.player;
            if (!player) return;
            this._invDirty = false;

            const eqContainer = document.getElementById('equipment-slots');
            eqContainer.innerHTML = '';
            for (const slot of RG.CONST.SLOTS) {
                const item = player.equipment[slot];
                const div  = document.createElement('div');
                div.className = 'equip-slot' + (item ? ' filled' : '');
                div.dataset.slot = slot;
                if (item) {
                    div.classList.add(`rarity-bg-${item.rarity}`);
                    div.setAttribute('draggable', 'true');
                }
                div.innerHTML = `
                    <span class="slot-icon">${RG.CONST.SLOT_EMOJI[slot]}</span>
                    <div style="flex:1;overflow:hidden">
                        <div class="slot-label">${RG.CONST.SLOT_LABELS[slot]}</div>
                        ${item ? `<div class="slot-name rarity-${item.rarity}">${item.name}</div>` : '<div class="slot-label">Empty</div>'}
                    </div>
                    ${item ? '<span class="slot-hint">dblclick/drag</span>' : ''}`;
                eqContainer.appendChild(div);
            }

            const header = document.querySelector('#inv-panel .inv-bag-header');
            if (header) header.textContent = `Bag (${player.inventory.length}/${RG.CONST.MAX_INVENTORY})`;

            const grid = document.getElementById('inventory-grid');
            grid.innerHTML = '';
            for (let i = 0; i < RG.CONST.MAX_INVENTORY; i++) {
                const item = player.inventory[i];
                const slot = document.createElement('div');
                slot.className = 'inv-slot';
                slot.dataset.idx = i;
                if (item) {
                    slot.classList.add(`rarity-bg-${item.rarity}`);
                    if (this._selectedItems.has(i)) slot.classList.add('selected');
                    slot.setAttribute('draggable', 'true');
                    slot.innerHTML = `<span style="font-size:16px;pointer-events:none">${item.emoji}</span>`;
                    slot.title = item.name + ' (dblclick to equip, drag to equipment slot, Shift+click to multi-select)';
                }
                grid.appendChild(slot);
            }

            document.getElementById('inv-hp-pot-count').textContent = player.potions.hp;
            document.getElementById('inv-hp-elixir-count').textContent = player.potions.hpElixir || 0;
            document.getElementById('inv-mp-pot-count').textContent = player.potions.mp;
            const goldEl = document.getElementById('inv-gold-display');
            if (goldEl) goldEl.textContent = `💰 ${player.gold}g`;

            this._updateMultiSelectUI();
        }

        updateQuests() {
            const qm = this.game.questManager;
            if (!qm) return;
            const list = document.getElementById('quest-list');
            list.innerHTML = '';
            for (const q of qm.getStatus()) {
                const pct = Math.min(100, Math.floor((q.progress / (q.target || 1)) * 100));
                const div = document.createElement('div');
                const isRepeat = q.repeatable;
                const completions = q.completions || 0;
                div.className = 'quest-item' + (q.done && !isRepeat ? ' completed' : '');
                div.innerHTML = `
                    <div class="quest-name">${q.done && !isRepeat ? '<span class="quest-check">✓</span>' : ''}${q.title}${isRepeat ? ' <span style="color:#ffaa00;font-size:10px">[Repeatable]</span>' : ''}${completions > 0 ? ` <span style="color:#40c0ff;font-size:10px">${completions}×</span>` : ''}</div>
                    <div class="quest-desc">${q.description}</div>
                    ${!q.done || isRepeat ? `
                    <div class="quest-progress-bar"><div class="quest-progress-fill" style="width:${pct}%"></div></div>
                    <div style="font-size:10px;color:var(--text-dim)">${q.progress}/${q.target}</div>` : ''}
                    <div class="quest-reward">🏆 ${q.rewardDesc}</div>`;
                list.appendChild(div);
            }
        }

        updateAchievements() {
            const am   = this.game.achievementManager;
            const list = document.getElementById('ach-list');
            list.innerHTML = '';
            let count = 0;
            for (const def of RG.AchievementData.list) {
                const unlocked = am.unlocked.has(def.id);
                if (unlocked) count++;
                const div = document.createElement('div');
                div.className = 'ach-item ' + (unlocked ? 'unlocked' : 'locked');
                div.innerHTML = `
                    <span class="ach-icon">${def.icon}</span>
                    <div class="ach-info"><div class="ach-name">${def.name}</div><div class="ach-desc">${def.desc}</div></div>
                    <span class="ach-unlocked-badge">${unlocked ? '✓' : ''}</span>`;
                list.appendChild(div);
            }
            document.getElementById('ach-count').textContent = count;
        }

        updateBossBar() {
            const dungeon = this.game.dungeon;
            if (!dungeon || !dungeon.isBossFloor) {
                document.getElementById('boss-bar-container').classList.remove('visible');
                return;
            }
            const boss      = dungeon.monsters.find(m => m.isBoss && m.hp > 0);
            const container = document.getElementById('boss-bar-container');
            if (!boss) { container.classList.remove('visible'); return; }
            container.classList.add('visible');
            document.getElementById('boss-name').textContent  = boss.name;
            document.getElementById('boss-phase').textContent = boss.bossData ? boss.bossData.phases[boss.phase].name : 'Phase 1';
            document.getElementById('boss-hp-fill').style.width = Math.max(0, (boss.hp / boss.maxHP) * 100) + '%';
        }

        updateBottomBar(player) {
            document.getElementById('bottom-turns').textContent = `Turn: ${player.turnCount}`;
            document.getElementById('bottom-kills').textContent = `Kills: ${player.totalKills}`;
            const dungeon = this.game.dungeon;
            if (dungeon) {
                const total = dungeon.monsters.length;
                const dead  = total - dungeon.getLivingMonsters().length;
                const pct   = total > 0 ? Math.floor((dead / total) * 100) : 100;
                document.getElementById('bottom-progress').textContent = `Cleared: ${pct}%`;
            }
        }

        addLogEntry(message, type = 'info') {
            this._logEntries.push({ message, type });
            if (this._logEntries.length > RG.CONST.LOG_MAX) this._logEntries.shift();
            const log = document.getElementById('combat-log');
            if (!log) return;
            const entry = document.createElement('div');
            entry.className = `log-entry ${type}`;
            entry.textContent = message;
            log.appendChild(entry);
            log.scrollTop = log.scrollHeight;
            while (log.children.length > RG.CONST.LOG_MAX) log.removeChild(log.firstChild);
        }

        showNotification(type, title, desc) {
            const area  = document.getElementById('notification-area');
            const notif = document.createElement('div');
            notif.className = `notification ${type}`;
            notif.innerHTML = `<div class="notif-title">${title}</div><div class="notif-desc">${desc}</div>`;
            area.appendChild(notif);
            setTimeout(() => { if (notif.parentNode) notif.parentNode.removeChild(notif); }, 4500);
        }

        destroy() {
            document.removeEventListener('click', this._docClickHandler);
            RG.EventBus.off('item:collected',    this._onInvDirty);
            RG.EventBus.off('player:equipped',   this._onInvDirty);
            RG.EventBus.off('player:unequipped', this._onInvDirty);
            RG.EventBus.off('player:healed',     this._onInvDirty);
            RG.EventBus.off('player:mpRestored', this._onInvDirty);
        }
    }

    RG.UIRenderer = UIRenderer;
})(window.RG);
