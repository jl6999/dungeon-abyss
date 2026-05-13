(function(RG) {
    class TileRenderer {
        constructor(ctx, minimapCtx) {
            this.ctx       = ctx;
            this.mmCtx     = minimapCtx;
            this.tileSize  = RG.CONST.TILE_SIZE;
        }

        setTileSize(size) { this.tileSize = size; }

        drawTiles(dungeon, camera) {
            const ctx  = this.ctx;
            const ts   = this.tileSize;
            const cols = Math.ceil(ctx.canvas.width  / ts) + 1;
            const rows = Math.ceil(ctx.canvas.height / ts) + 1;

            for (let row = 0; row < rows; row++) {
                for (let col = 0; col < cols; col++) {
                    const wx = camera.x + col;
                    const wy = camera.y + row;
                    if (wx < 0 || wy < 0 || wx >= dungeon.width || wy >= dungeon.height) continue;

                    const tile    = dungeon.tiles[wy][wx];
                    const isVis   = dungeon.visible[wy][wx];
                    const isFog   = dungeon.fog[wy][wx];

                    if (!isFog) continue;  // never seen — skip (black bg handles this)

                    const sx = col * ts;
                    const sy = row * ts;

                    // Draw base tile color
                    if (tile === 0) {
                        ctx.fillStyle = isVis ? '#1a1a22' : '#111118';
                    } else if (tile === 1) {
                        ctx.fillStyle = isVis ? '#2a2a38' : '#181820';
                    } else if (tile === 3) {  // stairs
                        ctx.fillStyle = isVis ? '#2a2a38' : '#181820';
                    } else {
                        ctx.fillStyle = isVis ? '#2a2a38' : '#181820';
                    }
                    ctx.fillRect(sx, sy, ts, ts);

                    if (!isVis) continue;  // In fog but not visible — don't draw details

                    // Floor pattern (subtle dot)
                    if (tile >= 1) {
                        ctx.fillStyle = 'rgba(255,255,255,0.03)';
                        ctx.fillRect(sx + ts/2 - 1, sy + ts/2 - 1, 2, 2);
                    }

                    // Wall top edge highlight
                    if (tile === 0) {
                        ctx.strokeStyle = '#2a2a35';
                        ctx.lineWidth = 1;
                        ctx.strokeRect(sx + 0.5, sy + 0.5, ts - 1, ts - 1);
                    }

                    // Stairs tile
                    if (tile === 3) {
                        ctx.font = `${ts - 6}px serif`;
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.fillStyle = '#fff';
                        ctx.globalAlpha = 0.9;
                        ctx.fillText('>', sx + ts/2, sy + ts/2);
                        ctx.globalAlpha = 1.0;
                        // Glow
                        ctx.shadowColor = '#80ffc0';
                        ctx.shadowBlur  = 8;
                        ctx.fillText('▼', sx + ts/2, sy + ts/2);
                        ctx.shadowBlur  = 0;
                    }
                }
            }
        }

        drawChests(dungeon, camera) {
            const ctx = this.ctx;
            const ts  = this.tileSize;
            for (const chest of dungeon.chests) {
                if (!dungeon.visible[chest.y] || !dungeon.visible[chest.y][chest.x]) continue;
                const sx = (chest.x - camera.x) * ts;
                const sy = (chest.y - camera.y) * ts;
                if (sx < -ts || sy < -ts || sx > ctx.canvas.width + ts || sy > ctx.canvas.height + ts) continue;
                ctx.font = `${ts - 4}px serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                if (!chest.opened) {
                    ctx.shadowColor = '#ffc040';
                    ctx.shadowBlur  = 6;
                    ctx.fillText('📦', sx + ts/2, sy + ts/2);
                    ctx.shadowBlur  = 0;
                } else {
                    ctx.globalAlpha = 0.4;
                    ctx.fillText('📂', sx + ts/2, sy + ts/2);
                    ctx.globalAlpha = 1.0;
                }
            }
        }

        drawFloorItems(dungeon, camera) {
            const ctx = this.ctx;
            const ts  = this.tileSize;
            for (const itemRef of dungeon.items) {
                if (!dungeon.visible[itemRef.y] || !dungeon.visible[itemRef.y][itemRef.x]) continue;
                const sx = (itemRef.x - camera.x) * ts;
                const sy = (itemRef.y - camera.y) * ts;
                if (sx < -ts || sy < -ts || sx > ctx.canvas.width + ts || sy > ctx.canvas.height + ts) continue;
                const color = RG.CONST.RARITY_COLORS[itemRef.item.rarity] || '#aaa';
                // Glow based on rarity
                if (itemRef.item.rarity >= 3) {
                    ctx.shadowColor = color;
                    ctx.shadowBlur  = 8;
                }
                ctx.font = `${ts - 6}px serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(itemRef.item.emoji || '🎁', sx + ts/2, sy + ts/2);
                ctx.shadowBlur = 0;
                // Rarity dot
                ctx.fillStyle = color;
                ctx.beginPath();
                ctx.arc(sx + ts - 3, sy + 3, 2, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        drawFog(dungeon, camera) {
            const ctx = this.ctx;
            const ts  = this.tileSize;
            const cols = Math.ceil(ctx.canvas.width  / ts) + 1;
            const rows = Math.ceil(ctx.canvas.height / ts) + 1;

            for (let row = 0; row < rows; row++) {
                for (let col = 0; col < cols; col++) {
                    const wx = camera.x + col;
                    const wy = camera.y + row;
                    if (wx < 0 || wy < 0 || wx >= dungeon.width || wy >= dungeon.height) continue;
                    if (!dungeon.fog[wy][wx]) {
                        // Never seen — full black
                        ctx.fillStyle = '#000';
                        ctx.fillRect(col * ts, row * ts, ts, ts);
                    } else if (!dungeon.visible[wy][wx]) {
                        // Seen but not visible — dark overlay
                        ctx.fillStyle = 'rgba(0,0,0,0.55)';
                        ctx.fillRect(col * ts, row * ts, ts, ts);
                    }
                }
            }
        }

        drawMinimap(dungeon, player, showMinimap) {
            if (!showMinimap || !this.mmCtx) return;
            const ctx = this.mmCtx;
            const mmW = dungeon.width;
            const mmH = dungeon.height;
            ctx.canvas.width  = mmW;
            ctx.canvas.height = mmH;
            ctx.clearRect(0, 0, mmW, mmH);

            // Draw tiles
            for (let y = 0; y < dungeon.height; y++) {
                for (let x = 0; x < dungeon.width; x++) {
                    if (!dungeon.fog[y][x]) continue;
                    const tile = dungeon.tiles[y][x];
                    if (tile === 0) {
                        ctx.fillStyle = dungeon.visible[y][x] ? '#1a1a2a' : '#111118';
                    } else if (tile === 3) {
                        ctx.fillStyle = '#40ffc0';
                    } else {
                        ctx.fillStyle = dungeon.visible[y][x] ? '#3a3a55' : '#222230';
                    }
                    ctx.fillRect(x, y, 1, 1);
                }
            }

            // Items
            for (const item of dungeon.items) {
                if (!dungeon.fog[item.y] || !dungeon.fog[item.y][item.x]) continue;
                ctx.fillStyle = '#ffcc00';
                ctx.fillRect(item.x, item.y, 1, 1);
            }

            // Monsters
            for (const m of dungeon.monsters) {
                if (!dungeon.visible[m.y] || !dungeon.visible[m.y][m.x]) continue;
                ctx.fillStyle = m.isBoss ? '#ff2020' : '#ff6060';
                ctx.fillRect(m.x, m.y, 1, 1);
            }

            // Player
            ctx.fillStyle = '#40ff80';
            ctx.fillRect(player.x, player.y, 2, 2);
        }
    }

    RG.TileRenderer = TileRenderer;
})(window.RG);
