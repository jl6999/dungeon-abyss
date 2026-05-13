(function(RG) {
    class Renderer {
        constructor(canvas, minimapCanvas) {
            this.canvas    = canvas;
            this.ctx       = canvas.getContext('2d');
            this.mmCanvas  = minimapCanvas;
            this.mmCtx     = minimapCanvas ? minimapCanvas.getContext('2d') : null;
            this.tileSize  = RG.CONST.TILE_SIZE;

            this.tileRenderer   = new RG.TileRenderer(this.ctx, this.mmCtx);
            this.entityRenderer = new RG.EntityRenderer(this.ctx);
            this.effectRenderer = new RG.EffectRenderer(this.ctx);
        }

        setTileSize(size) {
            this.tileSize = size;
            this.tileRenderer.setTileSize(size);
            this.entityRenderer.setTileSize(size);
            this.effectRenderer.setTileSize(size);
        }

        resize() {
            const wrap = this.canvas.parentElement;
            if (!wrap) return;
            this.canvas.width  = wrap.clientWidth;
            this.canvas.height = wrap.clientHeight;
        }

        draw(dungeon, player, camera, settings) {
            if (!dungeon || !player) return;
            const ctx = this.ctx;
            const W   = this.canvas.width;
            const H   = this.canvas.height;

            // Layer 0: Clear
            ctx.clearRect(0, 0, W, H);
            ctx.fillStyle = '#000';
            ctx.fillRect(0, 0, W, H);

            // Layer 1: Floor + Wall tiles
            this.tileRenderer.drawTiles(dungeon, camera);

            // Layer 2: Fog of war
            this.tileRenderer.drawFog(dungeon, camera);

            // Layer 3: Floor items
            this.tileRenderer.drawFloorItems(dungeon, camera);

            // Layer 4: Chests
            this.tileRenderer.drawChests(dungeon, camera);

            // Layer 5: Monsters
            this.entityRenderer.drawMonsters(dungeon, camera);

            // Layer 6: Player
            this.entityRenderer.drawPlayer(player, camera);

            // Layer 7: Effects (floating damage, particles)
            this.effectRenderer.draw();

            // Layer 8: Minimap
            const showMinimap = !settings || settings.minimap !== false;
            this.tileRenderer.drawMinimap(dungeon, player, showMinimap);
            if (showMinimap && this.mmCanvas) {
                // Draw minimap onto main canvas bottom-right
                const mmDisplayW = 96;
                const mmDisplayH = 72;
                const padding    = 8;
                const mx = W - mmDisplayW - padding;
                const my = H - mmDisplayH - padding;
                ctx.globalAlpha = 0.85;
                ctx.fillStyle = 'rgba(0,0,0,0.6)';
                ctx.fillRect(mx - 2, my - 2, mmDisplayW + 4, mmDisplayH + 4);
                ctx.drawImage(this.mmCanvas, mx, my, mmDisplayW, mmDisplayH);
                ctx.globalAlpha = 1.0;
                // Minimap border
                ctx.strokeStyle = 'rgba(100,100,150,0.5)';
                ctx.lineWidth = 1;
                ctx.strokeRect(mx - 1, my - 1, mmDisplayW + 2, mmDisplayH + 2);
            }
        }

        update(dt) {
            this.effectRenderer.update(dt);
        }

        destroy() {
            this.effectRenderer.destroy();
        }
    }

    RG.Renderer = Renderer;
})(window.RG);
