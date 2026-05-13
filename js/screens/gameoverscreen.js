(function(RG) {
    class GameOverScreen {
        constructor(game) {
            this.game = game;
            document.getElementById('btn-retry').addEventListener('click', () => {
                this.game.retryFloor();
            });
            document.getElementById('btn-go-menu').addEventListener('click', () => {
                this.game.changeState('mainmenu');
            });
        }

        onEnter(params) {
            const player  = params && params.player ? params.player : this.game.player;
            const victory = params && params.victory;
            const box     = document.getElementById('gameover-box');
            const title   = document.getElementById('gameover-title');
            const subtitle = document.getElementById('gameover-subtitle');

            if (victory) {
                box.classList.add('victory');
                title.className = 'victory-title';
                title.textContent = '⚔️ Victory!';
                subtitle.textContent = 'You have conquered the Dungeon Abyss! The legendary Excalibur is yours — your progress has been saved.';
                // Launch confetti
                this._launchConfetti();
            } else {
                box.classList.remove('victory');
                title.className = '';
                title.style.color = 'var(--red)';
                title.textContent = 'You Died';
                subtitle.textContent = 'Consumed by the dungeon\'s darkness...';
            }

            if (player) {
                document.getElementById('go-floor').textContent  = player.floor;
                document.getElementById('go-level').textContent  = player.level;
                document.getElementById('go-kills').textContent  = player.totalKills;
                document.getElementById('go-turns').textContent  = player.turnCount;
                document.getElementById('go-items').textContent  = player.totalItemsCollected;
                document.getElementById('go-quests').textContent = player.totalQuestsDone;
            }

            // Only show retry on death, not victory
            document.getElementById('btn-retry').style.display = victory ? 'none' : 'block';
        }

        onExit() {
            const box = document.getElementById('gameover-box');
            box.classList.remove('victory');
        }

        _launchConfetti() {
            const box  = document.getElementById('gameover-box');
            // Append a confetti container
            let eff = document.getElementById('victory-effects');
            if (!eff) {
                eff = document.createElement('div');
                eff.id = 'victory-effects';
                box.insertBefore(eff, box.firstChild);
            }
            eff.innerHTML = '';
            const colors = ['#ff4444', '#ffaa00', '#44ff44', '#4444ff', '#ff44ff', '#44ffff'];
            for (let i = 0; i < 40; i++) {
                const c = document.createElement('div');
                c.className = 'confetti';
                c.style.left      = Math.random() * 100 + '%';
                c.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
                c.style.animationDuration = (1.5 + Math.random() * 2) + 's';
                c.style.animationDelay    = Math.random() * 1 + 's';
                c.style.borderRadius      = Math.random() < 0.5 ? '50%' : '0';
                eff.appendChild(c);
            }
        }
    }

    RG.GameOverScreen = GameOverScreen;
})(window.RG);
