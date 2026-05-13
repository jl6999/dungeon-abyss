(function(RG) {
    class FloatingText {
        constructor(x, y, text, color, isCrit) {
            this.x    = x;
            this.y    = y;
            this.text = text;
            this.color = color;
            this.life  = 1.0;  // 0-1
            this.vy    = -1.8;  // pixels per second upward
            this.isCrit = isCrit;
        }
        update(dt) {
            this.y += this.vy * 60 * dt;
            this.life -= dt * 0.7;
            return this.life > 0;
        }
    }

    class Particle {
        constructor(x, y, vx, vy, color, life) {
            this.x = x; this.y = y;
            this.vx = vx; this.vy = vy;
            this.color = color;
            this.life = life;
            this.maxLife = life;
            this.size = 2 + Math.random() * 2;
        }
        update(dt) {
            this.x += this.vx * dt;
            this.y += this.vy * dt;
            this.vy += 100 * dt;  // gravity
            this.life -= dt;
            return this.life > 0;
        }
    }

    class EffectRenderer {
        constructor(ctx) {
            this.ctx       = ctx;
            this.tileSize  = RG.CONST.TILE_SIZE;
            this.floats    = [];
            this.particles = [];
            this._hitFlash = 0;  // flash timer
            this._hitFlashColor = 'rgba(255,0,0,0.15)';

            // Bind combat events
            this._onHit   = (e) => this._handleHit(e);
            this._onMiss  = (e) => this._handleMiss(e);
            this._onSkill = (e) => this._handleSkill(e);
            this._onHeal  = (e) => this._handleHeal(e);

            RG.EventBus.on('combat:hit',   this._onHit);
            RG.EventBus.on('combat:miss',  this._onMiss);
            RG.EventBus.on('combat:skill', this._onSkill);
            RG.EventBus.on('player:healed',this._onHeal);
        }

        setTileSize(size) { this.tileSize = size; }

        _screenPos(entity, camera) {
            const ts = this.tileSize;
            return {
                x: (entity.x - camera.x) * ts + ts / 2,
                y: (entity.y - camera.y) * ts + ts / 2
            };
        }

        _handleHit(e) {
            if (!RG.game || !RG.game.camera) return;
            const camera = RG.game.camera;
            const settings = RG.game.settings;
            if (settings && !settings.dmgNumbers) return;

            let pos;
            if (e.attacker === 'player' && e.target) {
                pos = this._screenPos(e.target, camera);
            } else if (e.target === 'player' && RG.game.player) {
                pos = this._screenPos(RG.game.player, camera);
                this._hitFlash = 0.2;
                this._hitFlashColor = 'rgba(255,0,0,0.18)';
            }

            if (pos && e.damage !== undefined) {
                const color = e.target === 'player' ? '#ff6060' : '#ffe060';
                const text  = e.crit ? `${e.damage}!` : `${e.damage}`;
                this.floats.push(new FloatingText(pos.x, pos.y - 10, text, e.crit ? '#ffffff' : color, e.crit));
                if (e.crit) {
                    this._spawnParticles(pos.x, pos.y, e.crit ? '#ffff80' : color, 8);
                }
            }
        }

        _handleMiss(e) {
            if (!RG.game || !RG.game.camera) return;
            const camera = RG.game.camera;
            let pos;
            if (e.target === 'player' && RG.game.player) pos = this._screenPos(RG.game.player, camera);
            else if (e.target) pos = this._screenPos(e.target, camera);
            if (pos) {
                this.floats.push(new FloatingText(pos.x, pos.y - 10, 'MISS', '#80ccff', false));
            }
        }

        _handleSkill(e) {
            if (!RG.game || !RG.game.camera || !RG.game.player) return;
            const camera = RG.game.camera;
            const pos    = this._screenPos(RG.game.player, camera);
            const colors = { heal: '#40ff80', evasion: '#40ffcc', aoe: '#ff8040' };
            const color  = colors[e.effect] || '#c080ff';
            if (e.effect === 'heal') {
                this.floats.push(new FloatingText(pos.x, pos.y - 10, `+${e.amount}`, '#40ff80', false));
                this._spawnParticles(pos.x, pos.y, '#40ff80', 12);
                this._hitFlash = 0.2;
                this._hitFlashColor = 'rgba(64,255,128,0.12)';
            } else if (e.effect === 'aoe') {
                this._spawnParticles(pos.x, pos.y, '#ff8040', 20);
            }
        }

        _handleHeal(e) {
            if (!RG.game || !RG.game.camera || !RG.game.player) return;
            const camera = RG.game.camera;
            const pos    = this._screenPos(RG.game.player, camera);
            this.floats.push(new FloatingText(pos.x, pos.y - 10, `+${e.amount}`, '#40ff80', false));
        }

        _spawnParticles(x, y, color, count) {
            for (let i = 0; i < count; i++) {
                const angle = Math.random() * Math.PI * 2;
                const speed = 50 + Math.random() * 100;
                this.particles.push(new Particle(
                    x, y,
                    Math.cos(angle) * speed,
                    Math.sin(angle) * speed - 80,
                    color,
                    0.4 + Math.random() * 0.4
                ));
            }
        }

        update(dt) {
            this.floats    = this.floats.filter(f => f.update(dt));
            this.particles = this.particles.filter(p => p.update(dt));
            if (this._hitFlash > 0) this._hitFlash -= dt;
        }

        draw() {
            const ctx = this.ctx;

            // Screen flash
            if (this._hitFlash > 0) {
                ctx.fillStyle = this._hitFlashColor;
                ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
            }

            // Particles
            for (const p of this.particles) {
                const alpha = p.life / p.maxLife;
                ctx.globalAlpha = alpha;
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalAlpha = 1.0;

            // Floating texts
            for (const f of this.floats) {
                ctx.globalAlpha = f.life;
                const size = f.isCrit ? 18 : 13;
                ctx.font = `bold ${size}px sans-serif`;
                ctx.textAlign    = 'center';
                ctx.textBaseline = 'middle';
                if (f.isCrit) {
                    ctx.shadowColor = f.color;
                    ctx.shadowBlur  = 8;
                }
                ctx.fillStyle = f.color;
                ctx.fillText(f.text, f.x, f.y);
                ctx.shadowBlur = 0;
            }
            ctx.globalAlpha = 1.0;
        }

        destroy() {
            RG.EventBus.off('combat:hit',    this._onHit);
            RG.EventBus.off('combat:miss',   this._onMiss);
            RG.EventBus.off('combat:skill',  this._onSkill);
            RG.EventBus.off('player:healed', this._onHeal);
        }
    }

    RG.EffectRenderer = EffectRenderer;
})(window.RG);
