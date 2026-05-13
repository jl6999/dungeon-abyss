(function(RG) {
    class MainMenu {
        constructor(game) {
            this.game    = game;
            this.canvas  = document.getElementById('menu-canvas');
            this.ctx     = this.canvas.getContext('2d');
            this.particles = [];
            this._rafId  = null;
            this._showingPlaySub = false;

            this._bindButtons();
        }

        _bindButtons() {
            document.getElementById('btn-play').addEventListener('click', () => this._showPlaySub());
            document.getElementById('btn-settings').addEventListener('click', () => this.game.changeState('settings'));
            document.getElementById('btn-exit').addEventListener('click', () => {
                if (confirm('Exit the game?')) window.close();
            });
            document.getElementById('btn-play-back').addEventListener('click', () => this._hidePlaySub());

            // New game — show slot picker to choose where to save
            document.getElementById('btn-new-game').addEventListener('click', () => {
                this._showSaveSlotPicker('new');
            });

            // Load game — show slot picker to choose which save to load
            document.getElementById('btn-load-game').addEventListener('click', () => {
                this._showSaveSlotPicker('load');
            });

            // Floor select (still tied to slot 0 / current slot)
            document.getElementById('btn-floor-select').addEventListener('click', () => {
                this.game.showFloorSelect();
            });

            // Save-slot overlay close
            const closeSlot = document.getElementById('btn-save-slot-close');
            if (closeSlot) closeSlot.addEventListener('click', () => this._hideSaveSlotOverlay());
        }

        _showSaveSlotPicker(mode) {
            // 'new' = pick slot for new game, 'load' = pick slot to load
            const overlay  = document.getElementById('save-slot-overlay');
            const list     = document.getElementById('save-slot-list');
            const title    = document.getElementById('save-slot-title');
            if (!overlay || !list) return;

            title.textContent = mode === 'load' ? '📂 Load Game' : '🆕 New Game — Choose Slot';
            const previews = RG.SaveManager.getSlotPreviews();
            list.innerHTML  = '';

            previews.forEach((preview, i) => {
                const card = document.createElement('div');
                card.className = 'save-slot-card ' + (preview ? 'occupied' : 'empty');

                if (preview) {
                    const d = new Date(preview.timestamp);
                    const dateStr = d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                    // Escape the character name before injecting into innerHTML. The validator
                    // (alphanumeric only) already excludes <, >, &, ", but escaping costs nothing
                    // and prevents accidental injection if the rules ever loosen.
                    const safeName = this._escapeHTML(preview.name || 'Hero');
                    card.innerHTML = `
                        <div class="slot-header">
                            <span class="slot-num">Slot ${i + 1}</span>
                            <span class="slot-name">${safeName}</span>
                            <span class="slot-date">${dateStr}</span>
                        </div>
                        <div class="slot-info">
                            <span class="slot-level">⚔️ Level ${preview.level}</span>
                            <span class="slot-floor">🏰 Floor ${preview.floor}</span>
                            <span class="slot-kills">💀 ${preview.kills} kills</span>
                        </div>
                        <div class="slot-btns">
                            ${mode === 'load' ? `<button class="btn success slot-load-btn" data-slot="${i}">Load</button>` : `<button class="btn warn slot-overwrite-btn" data-slot="${i}">Overwrite</button>`}
                            <button class="btn danger slot-delete-btn" data-slot="${i}">Delete</button>
                        </div>`;
                } else {
                    card.innerHTML = `
                        <div class="slot-header"><span class="slot-num">Slot ${i + 1}</span><span class="slot-date">Empty</span></div>
                        <div class="slot-info empty-slot-info">No save data</div>
                        <div class="slot-btns">
                            ${mode === 'new' ? `<button class="btn success slot-new-btn" data-slot="${i}">Save Here</button>` : ''}
                        </div>`;
                }

                list.appendChild(card);
            });

            // Bind slot buttons
            list.querySelectorAll('.slot-load-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const slot = parseInt(btn.dataset.slot);
                    this.game.currentSaveSlot = slot;
                    this._hideSaveSlotOverlay();
                    this.game.continueGame(slot);
                });
            });

            list.querySelectorAll('.slot-new-btn, .slot-overwrite-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const slot = parseInt(btn.dataset.slot);
                    const isOccupied = previews[slot] !== null;
                    if (isOccupied && !confirm(`Overwrite Slot ${slot + 1}? This cannot be undone.`)) return;
                    if (isOccupied) RG.SaveManager.deleteSave(slot);
                    this.game.currentSaveSlot = slot;
                    this._hideSaveSlotOverlay();
                    // Insert character-name step between slot selection and game start.
                    // The slot is reserved (any prior save already deleted above) — the modal's
                    // Cancel button leaves the slot empty, which is the desired behavior.
                    this._showNameInput(slot);
                });
            });

            list.querySelectorAll('.slot-delete-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const slot = parseInt(btn.dataset.slot);
                    if (!confirm(`Delete Slot ${slot + 1}? This cannot be undone.`)) return;
                    RG.SaveManager.deleteSave(slot);
                    this._showSaveSlotPicker(mode); // refresh
                });
            });

            overlay.classList.add('active');
        }

        _hideSaveSlotOverlay() {
            const overlay = document.getElementById('save-slot-overlay');
            if (overlay) overlay.classList.remove('active');
        }

        _escapeHTML(s) {
            return String(s).replace(/[&<>"']/g, c => (
                { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
            ));
        }

        _showNameInput(slot) {
            const overlay   = document.getElementById('name-input-overlay');
            const input     = document.getElementById('char-name-input');
            const errorEl   = document.getElementById('name-input-error');
            const subtitle  = document.getElementById('name-input-subtitle');
            const confirm   = document.getElementById('btn-name-confirm');
            const cancel    = document.getElementById('btn-name-cancel');
            if (!overlay || !input || !confirm || !cancel) return;

            subtitle.textContent = `Slot ${slot + 1}`;
            input.value = '';
            input.classList.remove('invalid');
            errorEl.textContent = '';
            confirm.disabled = true;

            // Listeners are re-bound each open via clone-replace so we don't accumulate.
            const freshInput   = this._replaceWithClone(input);
            const freshConfirm = this._replaceWithClone(confirm);
            const freshCancel  = this._replaceWithClone(cancel);

            const validateLive = () => {
                const v   = freshInput.value;
                const ok  = RG.SaveManager.isValidName(v);
                freshConfirm.disabled = !ok;
                if (v.length === 0) {
                    freshInput.classList.remove('invalid');
                    errorEl.textContent = '';
                } else if (!ok) {
                    freshInput.classList.add('invalid');
                    errorEl.textContent = '3-12 letters or digits only.';
                } else {
                    freshInput.classList.remove('invalid');
                    errorEl.textContent = '';
                }
            };

            const submit = () => {
                const name = freshInput.value;
                if (!RG.SaveManager.isValidName(name)) { validateLive(); return; }
                this._hideNameInput();
                this.game.currentSaveSlot = slot;
                this.game.startNewGame(slot, name);
            };

            freshInput.addEventListener('input', validateLive);
            freshInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') submit();
                else if (e.key === 'Escape') this._hideNameInput();
            });
            freshConfirm.addEventListener('click', submit);
            freshCancel.addEventListener('click', () => this._hideNameInput());

            overlay.classList.add('active');
            setTimeout(() => freshInput.focus(), 50);
        }

        _hideNameInput() {
            const overlay = document.getElementById('name-input-overlay');
            if (overlay) overlay.classList.remove('active');
        }

        // Replace an element with a clone of itself; returns the fresh node.
        // Used to drop all previously attached listeners in one shot.
        _replaceWithClone(el) {
            const clone = el.cloneNode(true);
            el.parentNode.replaceChild(clone, el);
            return clone;
        }

        onEnter() {
            this._resize();
            this._spawnParticles();
            this._animate();
            window.addEventListener('resize', () => this._resize());

            const hasAnySave = RG.SaveManager.hasAnySave();
            const loadBtn = document.getElementById('btn-load-game');
            if (loadBtn) loadBtn.disabled = !hasAnySave;
            document.getElementById('btn-floor-select').disabled = !hasAnySave;

            this._hidePlaySub();
        }

        onExit() {
            if (this._rafId) cancelAnimationFrame(this._rafId);
        }

        _resize() {
            this.canvas.width  = window.innerWidth;
            this.canvas.height = window.innerHeight;
        }

        _showPlaySub() {
            document.getElementById('menu-main-btns').style.display = 'none';
            document.getElementById('play-submenu').classList.add('active');
            this._showingPlaySub = true;
        }

        _hidePlaySub() {
            const main = document.getElementById('menu-main-btns');
            main.style.display     = 'flex';
            main.style.flexDirection = 'column';
            main.style.gap         = '14px';
            document.getElementById('play-submenu').classList.remove('active');
            this._showingPlaySub = false;
        }

        _spawnParticles() {
            this.particles = [];
            const count = Math.floor((window.innerWidth * window.innerHeight) / 7000);
            for (let i = 0; i < count; i++) {
                this.particles.push(this._makeParticle(true));
            }
        }

        _makeParticle(randomY) {
            const W = this.canvas.width  || window.innerWidth;
            const H = this.canvas.height || window.innerHeight;
            return {
                x:     Math.random() * W,
                y:     randomY ? Math.random() * H : H + 10,
                vx:    (Math.random() - 0.5) * 20,
                vy:    -(15 + Math.random() * 50),
                size:  1 + Math.random() * 1.5,
                alpha: 0.2 + Math.random() * 0.5,
                hue:   Math.random() < 0.6 ? (260 + Math.random() * 40) : (20 + Math.random() * 20)
            };
        }

        _animate() {
            this._rafId = requestAnimationFrame(() => this._animate());
            const ctx = this.ctx;
            const W   = this.canvas.width;
            const H   = this.canvas.height;
            const dt  = 0.016;
            ctx.clearRect(0, 0, W, H);
            for (let i = this.particles.length - 1; i >= 0; i--) {
                const p = this.particles[i];
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                p.alpha -= dt * 0.15;
                if (p.y < -10 || p.alpha <= 0) {
                    this.particles[i] = this._makeParticle(false);
                    continue;
                }
                ctx.globalAlpha = Math.max(0, p.alpha);
                ctx.fillStyle   = `hsl(${p.hue}, 80%, 65%)`;
                ctx.shadowColor = ctx.fillStyle;
                ctx.shadowBlur  = 3;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalAlpha = 1.0;
            ctx.shadowBlur  = 0;
        }
    }

    RG.MainMenu = MainMenu;
})(window.RG);
