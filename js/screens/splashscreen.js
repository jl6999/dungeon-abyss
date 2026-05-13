(function(RG) {
    class SplashScreen {
        constructor(game) {
            this.game     = game;
            this.canvas   = document.getElementById('splash-canvas');
            this.ctx      = this.canvas.getContext('2d');
            this.fill     = document.getElementById('splash-loading-fill');
            this.label    = document.getElementById('splash-loading-label');
            this.progress = 0;
            this.particles = [];
            this._rafId   = null;
            this._startTime = null;
            this.duration = 2200;  // ms total loading
        }

        onEnter() {
            this._startTime = Date.now();
            this._resize();
            this._spawnParticles();
            this._animate();
            window.addEventListener('resize', () => this._resize());

            // Run QA checks during loading
            setTimeout(() => {
                const qa = new RG.QAValidator();
                qa.runStartupChecks();
                this.game.qaValidator = qa;
                // Console alias for the verification steps in docs/manual testing.
                RG.qa = qa;
            }, 200);
        }

        onExit() {
            if (this._rafId) cancelAnimationFrame(this._rafId);
        }

        _resize() {
            this.canvas.width  = window.innerWidth;
            this.canvas.height = window.innerHeight;
        }

        _spawnParticles() {
            this.particles = [];
            const count = Math.floor((window.innerWidth * window.innerHeight) / 8000);
            for (let i = 0; i < count; i++) {
                this.particles.push(this._createParticle(true));
            }
        }

        _createParticle(randomY) {
            return {
                x:     Math.random() * (this.canvas.width || window.innerWidth),
                y:     randomY
                    ? Math.random() * (this.canvas.height || window.innerHeight)
                    : (this.canvas.height || window.innerHeight) + 10,
                vx:    (Math.random() - 0.5) * 30,
                vy:    -(20 + Math.random() * 60),
                size:  1 + Math.random() * 2,
                alpha: 0.3 + Math.random() * 0.7,
                color: Math.random() < 0.5
                    ? `hsl(${260 + Math.random() * 40}, 80%, ${60 + Math.random() * 20}%)`
                    : `hsl(${20 + Math.random() * 20}, 90%, ${60 + Math.random() * 20}%)`
            };
        }

        _animate() {
            this._rafId = requestAnimationFrame(() => {
                const elapsed = Date.now() - this._startTime;
                const pct     = Math.min(1, elapsed / this.duration);

                // Update progress bar
                this.progress = Math.min(100, pct * 100);
                this.fill.style.width = this.progress + '%';

                // Loading label stages
                if (pct < 0.3)       this.label.textContent = 'Generating dungeons...';
                else if (pct < 0.6)  this.label.textContent = 'Spawning monsters...';
                else if (pct < 0.85) this.label.textContent = 'Sharpening blades...';
                else                 this.label.textContent = 'Entering the Abyss...';

                // Draw particles
                this._drawParticles();

                if (pct < 1.0) {
                    this._animate();
                } else {
                    // Transition to main menu
                    setTimeout(() => {
                        this.game.changeState('mainmenu');
                    }, 200);
                }
            });
        }

        _drawParticles() {
            const ctx = this.ctx;
            const W   = this.canvas.width;
            const H   = this.canvas.height;
            ctx.clearRect(0, 0, W, H);

            const dt = 0.016;
            for (let i = this.particles.length - 1; i >= 0; i--) {
                const p = this.particles[i];
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                p.alpha -= dt * 0.2;
                if (p.y < -10 || p.alpha <= 0) {
                    this.particles[i] = this._createParticle(false);
                    continue;
                }
                ctx.globalAlpha = Math.max(0, p.alpha);
                ctx.fillStyle   = p.color;
                ctx.shadowColor = p.color;
                ctx.shadowBlur  = 4;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalAlpha = 1.0;
            ctx.shadowBlur  = 0;
        }
    }

    RG.SplashScreen = SplashScreen;
})(window.RG);
