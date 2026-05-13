(function(RG) {
    class EntityRenderer {
        constructor(ctx) {
            this.ctx      = ctx;
            this.tileSize = RG.CONST.TILE_SIZE;
        }

        setTileSize(size) { this.tileSize = size; }

        // Canvas-drawn knight: helmet + torso + shield (left) + sword (right)
        drawPlayer(player, camera) {
            const ctx = this.ctx;
            const ts  = this.tileSize;
            const sx  = (player.x - camera.x) * ts;
            const sy  = (player.y - camera.y) * ts;
            const sc  = ts / 32; // scale factor relative to 32px base tile
            const cx  = sx + ts / 2;
            const cy  = sy + ts / 2;

            // HP-based armor tint
            const hpPct = player.maxHP > 0 ? player.hp / player.maxHP : 1;
            const armorColor  = hpPct > 0.5 ? '#aaaacc' : hpPct > 0.25 ? '#bbaa44' : '#cc5544';
            const armorShade  = hpPct > 0.5 ? '#888899' : hpPct > 0.25 ? '#887733' : '#993333';

            // Evasion glow
            if (player.evasionTurns > 0) {
                ctx.shadowColor = '#40ffcc';
                ctx.shadowBlur  = 12;
            }

            // === Shield (left side) ===
            ctx.fillStyle = '#2255aa';
            ctx.fillRect(sx + 2 * sc, sy + 10 * sc, 7 * sc, 14 * sc);
            // Shield highlight
            ctx.fillStyle = '#4477cc';
            ctx.fillRect(sx + 3 * sc, sy + 11 * sc, 2 * sc, 6 * sc);
            // Shield border
            ctx.strokeStyle = '#88aaee';
            ctx.lineWidth = sc;
            ctx.strokeRect(sx + 2 * sc, sy + 10 * sc, 7 * sc, 14 * sc);

            // === Torso / body armor ===
            ctx.fillStyle = armorShade;
            ctx.fillRect(sx + 10 * sc, sy + 12 * sc, 12 * sc, 14 * sc);
            // Chest plate highlight
            ctx.fillStyle = armorColor;
            ctx.fillRect(sx + 12 * sc, sy + 13 * sc, 4 * sc, 6 * sc);

            // === Helmet ===
            ctx.fillStyle = armorColor;
            ctx.beginPath();
            ctx.arc(cx, sy + 8 * sc, 7 * sc, Math.PI, 0, false); // half-circle top
            ctx.fill();
            ctx.fillRect(sx + 9 * sc, sy + 5 * sc, 14 * sc, 5 * sc); // helmet body
            // Visor slit
            ctx.fillStyle = '#1a1a2a';
            ctx.fillRect(cx - 4 * sc, sy + 7 * sc, 8 * sc, 2 * sc);
            // Helmet border
            ctx.strokeStyle = '#ccccee';
            ctx.lineWidth = sc;
            ctx.strokeRect(sx + 9 * sc, sy + 5 * sc, 14 * sc, 5 * sc);

            // === Sword (right side, angled) ===
            ctx.save();
            ctx.translate(sx + 25 * sc, sy + 7 * sc);
            ctx.rotate(Math.PI / 5);
            // Blade
            ctx.fillStyle = '#e8d840';
            ctx.fillRect(-sc, 0, 2 * sc, 16 * sc);
            // Crossguard
            ctx.fillStyle = '#a06820';
            ctx.fillRect(-4 * sc, -2 * sc, 8 * sc, 3 * sc);
            // Handle
            ctx.fillStyle = '#603010';
            ctx.fillRect(-sc, 16 * sc, 2 * sc, 5 * sc);
            ctx.restore();

            ctx.shadowBlur = 0;

            // HP indicator ring if damaged
            if (player.hp < player.maxHP) {
                const pct = player.hp / player.maxHP;
                ctx.strokeStyle = pct > 0.5 ? '#40c060' : pct > 0.25 ? '#c0c020' : '#e04040';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(cx, cy, ts / 2 - 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
                ctx.stroke();
            }
        }

        drawMonsters(dungeon, camera) {
            const ctx = this.ctx;
            const ts  = this.tileSize;
            for (const monster of dungeon.monsters) {
                if (monster.hp <= 0) continue;
                if (!dungeon.visible[monster.y] || !dungeon.visible[monster.y][monster.x]) continue;
                const sx = (monster.x - camera.x) * ts;
                const sy = (monster.y - camera.y) * ts;
                if (sx < -ts || sy < -ts || sx > ctx.canvas.width + ts || sy > ctx.canvas.height + ts) continue;

                if (monster.isBoss) {
                    ctx.shadowColor = '#ff4040';
                    ctx.shadowBlur  = 16;
                }

                ctx.font = `${monster.isBoss ? ts + 4 : ts - 6}px serif`;
                ctx.textAlign    = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(monster.emoji, sx + ts / 2, sy + ts / 2);
                ctx.shadowBlur = 0;

                if (monster.isBoss || monster.hp < monster.maxHP) {
                    this._drawHealthBar(ctx, sx, sy, ts, monster);
                }

                if (monster.aggro && !monster.isBoss) {
                    ctx.fillStyle    = '#ff4040';
                    ctx.font         = '8px sans-serif';
                    ctx.textAlign    = 'center';
                    ctx.textBaseline = 'top';
                    ctx.fillText('!', sx + ts - 4, sy + 2);
                }
            }
        }

        _drawHealthBar(ctx, sx, sy, ts, monster) {
            const barW = ts - 4;
            const barH = 4;
            const barX = sx + 2;
            const barY = sy + ts - barH - 2;
            const pct  = Math.max(0, monster.hp / monster.maxHP);

            ctx.fillStyle = 'rgba(0,0,0,0.7)';
            ctx.fillRect(barX, barY, barW, barH);

            ctx.fillStyle = pct > 0.5 ? '#40c060' : pct > 0.25 ? '#c0c020' : '#e04040';
            ctx.fillRect(barX, barY, Math.floor(barW * pct), barH);

            ctx.strokeStyle = 'rgba(0,0,0,0.5)';
            ctx.lineWidth   = 0.5;
            ctx.strokeRect(barX, barY, barW, barH);
        }

        drawPlayerIndicator(player, camera) {
            // Reserved for off-screen arrow indicator
        }
    }

    RG.EntityRenderer = EntityRenderer;
})(window.RG);
