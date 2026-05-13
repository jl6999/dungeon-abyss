(function(RG) {
    class Room {
        constructor(x, y, w, h) {
            this.x = x; this.y = y; this.w = w; this.h = h;
            this.cx = Math.floor(x + w / 2);
            this.cy = Math.floor(y + h / 2);
            this.connected = [];
        }
        contains(px, py) {
            return px >= this.x && px < this.x + this.w && py >= this.y && py < this.y + this.h;
        }
        randomFloor() {
            return {
                x: RG.Utils.rand(this.x + 1, this.x + this.w - 2),
                y: RG.Utils.rand(this.y + 1, this.y + this.h - 2)
            };
        }
    }

    class Dungeon {
        constructor(floor) {
            this.floor    = floor;
            this.width    = RG.CONST.DUNGEON_W;
            this.height   = RG.CONST.DUNGEON_H;
            this.tiles    = [];   // 2D: 0=wall, 1=floor, 2=door, 3=stairs
            this.rooms    = [];
            this.monsters = [];
            this.items    = [];   // Array<{x, y, item}>
            this.chests   = [];   // Array<{x, y, opened, item}>
            this.stairs   = null; // {x, y}
            this.startPos = { x: 0, y: 0 };
            this.fog      = [];   // 2D bool: revealed at any point
            this.visible  = [];   // 2D bool: currently in LOS
            this.isBossFloor = RG.CONST.BOSS_FLOORS.has(floor);
        }

        generate() {
            this._initTiles();
            this._bspPartition(1, 1, this.width - 2, this.height - 2, 0);
            this._connectRooms();
            this._placeStairs();
            this._placeMonsters();
            this._placeItems();
            this._placeChests();
            return this;
        }

        _initTiles() {
            this.tiles   = Array.from({ length: this.height }, () => new Array(this.width).fill(0));
            this.fog     = Array.from({ length: this.height }, () => new Array(this.width).fill(false));
            this.visible = Array.from({ length: this.height }, () => new Array(this.width).fill(false));
        }

        _bspPartition(x, y, w, h, depth) {
            const MIN_ROOM  = 6;
            const MIN_SPLIT = MIN_ROOM * 3;  // need room for 2 rooms + buffer
            const MAX_DEPTH = 5;
            const roomCount = this.rooms.length;
            const targetRooms = RG.Utils.rand(RG.CONST.ROOMS_MIN, RG.CONST.ROOMS_MAX);

            const canSplitH = w >= MIN_SPLIT;
            const canSplitV = h >= MIN_SPLIT;
            const shouldStop = depth >= MAX_DEPTH || roomCount >= targetRooms || (!canSplitH && !canSplitV);

            if (shouldStop) {
                // Create room if space allows
                if (w < MIN_ROOM + 2 || h < MIN_ROOM + 2) return;
                const maxRW = Math.min(14, w - 2);
                const maxRH = Math.min(10, h - 2);
                if (maxRW < MIN_ROOM || maxRH < MIN_ROOM) return;
                const rw = RG.Utils.rand(MIN_ROOM, maxRW);
                const rh = RG.Utils.rand(MIN_ROOM, maxRH);
                const rx = x + RG.Utils.rand(1, Math.max(1, w - rw - 1));
                const ry = y + RG.Utils.rand(1, Math.max(1, h - rh - 1));
                // Bounds check
                if (rx + rw > x + w || ry + rh > y + h) return;
                const room = new Room(rx, ry, rw, rh);
                this.rooms.push(room);
                for (let dy = 0; dy < rh; dy++) {
                    for (let dx = 0; dx < rw; dx++) {
                        if (ry + dy < this.height && rx + dx < this.width) {
                            this.tiles[ry + dy][rx + dx] = 1;
                        }
                    }
                }
                return;
            }

            // Split along the longer axis that allows splitting
            const splitH = canSplitH && (!canSplitV || w > h);
            if (splitH) {
                const split = RG.Utils.rand(MIN_ROOM, w - MIN_ROOM);
                this._bspPartition(x, y, split, h, depth + 1);
                this._bspPartition(x + split, y, w - split, h, depth + 1);
            } else {
                const split = RG.Utils.rand(MIN_ROOM, h - MIN_ROOM);
                this._bspPartition(x, y, w, split, depth + 1);
                this._bspPartition(x, y + split, w, h - split, depth + 1);
            }
        }

        _connectRooms() {
            if (this.rooms.length < 2) return;
            // Prim's-style MST: connect nearest unconnected room
            const connected = [this.rooms[0]];
            const remaining = this.rooms.slice(1);
            while (remaining.length > 0) {
                let bestDist = Infinity, bestC = null, bestR = null;
                for (const c of connected) {
                    for (const r of remaining) {
                        const d = RG.Utils.dist(c.cx, c.cy, r.cx, r.cy);
                        if (d < bestDist) { bestDist = d; bestC = c; bestR = r; }
                    }
                }
                if (bestC && bestR) {
                    this._digCorridor(bestC.cx, bestC.cy, bestR.cx, bestR.cy);
                    bestC.connected.push(bestR);
                    bestR.connected.push(bestC);
                    connected.push(bestR);
                    remaining.splice(remaining.indexOf(bestR), 1);
                } else break;
            }
            // Add a few extra connections for loops (makes map more interesting)
            for (let i = 0; i < 2; i++) {
                const a = RG.Utils.randomChoice(this.rooms);
                const b = RG.Utils.randomChoice(this.rooms);
                if (a !== b) this._digCorridor(a.cx, a.cy, b.cx, b.cy);
            }
        }

        _digCorridor(x1, y1, x2, y2) {
            // L-shaped corridor: go horizontal then vertical
            const hFirst = Math.random() < 0.5;
            if (hFirst) {
                this._digHorizontal(Math.min(x1, x2), Math.max(x1, x2), y1);
                this._digVertical(Math.min(y1, y2), Math.max(y1, y2), x2);
            } else {
                this._digVertical(Math.min(y1, y2), Math.max(y1, y2), x1);
                this._digHorizontal(Math.min(x1, x2), Math.max(x1, x2), y2);
            }
        }

        _digHorizontal(x1, x2, y) {
            for (let x = x1; x <= x2; x++) {
                if (y >= 0 && y < this.height && x >= 0 && x < this.width) {
                    this.tiles[y][x] = Math.max(this.tiles[y][x], 1);
                }
            }
        }

        _digVertical(y1, y2, x) {
            for (let y = y1; y <= y2; y++) {
                if (y >= 0 && y < this.height && x >= 0 && x < this.width) {
                    this.tiles[y][x] = Math.max(this.tiles[y][x], 1);
                }
            }
        }

        _placeStairs() {
            // Start in first room, stairs in last room
            const startRoom = this.rooms[0];
            const endRoom   = this.rooms[this.rooms.length - 1];
            this.startPos   = startRoom.randomFloor();
            const stairPos  = endRoom.randomFloor();
            this.tiles[stairPos.y][stairPos.x] = 3;
            this.stairs = stairPos;
        }

        _placeMonsters() {
            const monsterCount = RG.CONST.monstersPerFloor(this.floor);
            const validRooms   = this.rooms.slice(1);  // skip spawn room

            if (this.isBossFloor) {
                // Place boss in last room
                const bossRoom = this.rooms[this.rooms.length - 1];
                const bossData = RG.BossData.getByFloor(this.floor);
                if (bossData) {
                    const bossLevel = RG.CONST.bossLevelFromFloor(this.floor);
                    // Use the boss template as a "monster template"
                    const bossTemplate = {
                        type: bossData.type, name: bossData.name,
                        emoji: bossData.emoji, color: bossData.color,
                        aggroRange: 12, attackInterval: 2,
                        lootChance: bossData.lootChance, potionChance: 0,
                        baseHP: bossData.baseHP, baseDamage: bossData.baseDamage, baseArmor: bossData.baseArmor,
                        growthHP: 0.05, growthDmg: 0.04, growthArmor: 0.04,
                        baseXP: bossData.xpReward
                    };
                    const boss = new RG.Monster(bossTemplate, bossLevel, this.floor, true, bossData);
                    const pos  = bossRoom.randomFloor();
                    boss.x = pos.x; boss.y = pos.y;
                    this.monsters.push(boss);
                }
            }

            // Regular monsters
            const templates = RG.MonsterData.getForFloor(this.floor);
            if (templates.length === 0) return;

            for (let i = 0; i < monsterCount; i++) {
                const room = RG.Utils.randomChoice(validRooms.length ? validRooms : this.rooms.slice(1));
                const template = RG.Utils.randomChoice(templates);
                const level = RG.CONST.monsterLevelFromFloor(this.floor);
                const monster = new RG.Monster(template, level, this.floor, false, null);
                const pos = this._findFreeFloorInRoom(room);
                if (pos) {
                    monster.x = pos.x; monster.y = pos.y;
                    this.monsters.push(monster);
                }
            }
        }

        _placeItems() {
            // Place a few items on the ground in various rooms
            const count = Math.floor(1 + this.floor * 0.1);
            for (let i = 0; i < count; i++) {
                const room = RG.Utils.randomChoice(this.rooms);
                const pos  = this._findFreeFloorInRoom(room);
                if (pos && !this._hasItemAt(pos.x, pos.y)) {
                    const item = RG.ItemFactory.generate(this.floor);
                    this.items.push({ x: pos.x, y: pos.y, item });
                }
            }
        }

        _placeChests() {
            // 1-3 chests per floor
            const count = RG.Utils.rand(1, 3);
            for (let i = 0; i < count; i++) {
                const room = RG.Utils.randomChoice(this.rooms);
                const pos  = this._findFreeFloorInRoom(room);
                if (pos && !this._hasItemAt(pos.x, pos.y) && !this._hasChestAt(pos.x, pos.y)) {
                    const rarity = Math.min(4, Math.floor(this.floor / 12));
                    const item = RG.ItemFactory.generate(this.floor, Math.min(4, rarity + 1));
                    this.chests.push({ x: pos.x, y: pos.y, opened: false, item });
                }
            }
        }

        _findFreeFloorInRoom(room) {
            for (let attempt = 0; attempt < 20; attempt++) {
                const pos = room.randomFloor();
                if (this.tiles[pos.y] && this.tiles[pos.y][pos.x] === 1 &&
                    !this.getMonsterAt(pos.x, pos.y) &&
                    !this._hasItemAt(pos.x, pos.y)) {
                    return pos;
                }
            }
            return null;
        }

        _hasItemAt(x, y) {
            return this.items.some(i => i.x === x && i.y === y) ||
                   this.chests.some(c => c.x === x && c.y === y);
        }

        _hasChestAt(x, y) {
            return this.chests.some(c => c.x === x && c.y === y);
        }

        // Update fog of war using simple radius reveal
        updateFOV(px, py) {
            const R = RG.CONST.FOV_RADIUS;
            // Clear visible array
            for (let y = 0; y < this.height; y++) {
                for (let x = 0; x < this.width; x++) {
                    this.visible[y][x] = false;
                }
            }
            // Shadowcasting lite: cast rays in circle
            for (let angle = 0; angle < 360; angle += 4) {
                const rad = (angle * Math.PI) / 180;
                let rx = px + 0.5, ry = py + 0.5;
                const dx = Math.cos(rad), dy = Math.sin(rad);
                for (let step = 0; step < R; step++) {
                    const tx = Math.floor(rx), ty = Math.floor(ry);
                    if (tx < 0 || tx >= this.width || ty < 0 || ty >= this.height) break;
                    this.visible[ty][tx] = true;
                    this.fog[ty][tx]     = true;
                    if (this.tiles[ty][tx] === 0) break;  // wall blocks LOS
                    rx += dx; ry += dy;
                }
            }
            // Always reveal player tile and immediate neighbors
            for (let dy = -1; dy <= 1; dy++) {
                for (let dx = -1; dx <= 1; dx++) {
                    const nx = px + dx, ny = py + dy;
                    if (nx >= 0 && nx < this.width && ny >= 0 && ny < this.height) {
                        this.visible[ny][nx] = true;
                        this.fog[ny][nx] = true;
                    }
                }
            }
        }

        isWalkable(x, y) {
            if (x < 0 || y < 0 || x >= this.width || y >= this.height) return false;
            return this.tiles[y][x] >= 1;
        }

        getMonsterAt(x, y) {
            return this.monsters.find(m => m.x === x && m.y === y && m.hp > 0) || null;
        }

        getItemAt(x, y) {
            return this.items.find(i => i.x === x && i.y === y) || null;
        }

        getChestAt(x, y) {
            return this.chests.find(c => c.x === x && c.y === y && !c.opened) || null;
        }

        removeMonster(monster) {
            const idx = this.monsters.indexOf(monster);
            if (idx !== -1) this.monsters.splice(idx, 1);
        }

        removeItem(itemRef) {
            const idx = this.items.findIndex(i => i === itemRef);
            if (idx !== -1) this.items.splice(idx, 1);
        }

        getLivingMonsters() {
            return this.monsters.filter(m => m.hp > 0);
        }

        isCleared() {
            return this.getLivingMonsters().length === 0;
        }

        // Count all walkable tiles (for connectivity check)
        countFloorTiles() {
            let count = 0;
            for (let y = 0; y < this.height; y++) for (let x = 0; x < this.width; x++) if (this.tiles[y][x] >= 1) count++;
            return count;
        }

        serialize() {
            return {
                floor: this.floor,
                tiles: this.tiles.map(row => Array.from(row)),
                fog:   this.fog.map(row => Array.from(row)),
                startPos: this.startPos,
                stairs: this.stairs,
                monsters: this.monsters.map(m => m.serialize()),
                items: this.items.map(i => ({ x: i.x, y: i.y, item: i.item.serialize() })),
                chests: this.chests.map(c => ({ x: c.x, y: c.y, opened: c.opened, item: c.item.serialize() }))
            };
        }

        static deserialize(data) {
            const d = new Dungeon(data.floor);
            d.tiles    = data.tiles;
            d.fog      = data.fog;
            d.visible  = Array.from({ length: d.height }, () => new Array(d.width).fill(false));
            d.startPos = data.startPos;
            d.stairs   = data.stairs;
            d.monsters = data.monsters.map(md => RG.Monster.deserialize(md));
            d.items    = data.items.map(id => ({ x: id.x, y: id.y, item: RG.Item.deserialize(id.item) }));
            d.chests   = data.chests.map(cd => ({ x: cd.x, y: cd.y, opened: cd.opened, item: RG.Item.deserialize(cd.item) }));
            return d;
        }
    }

    RG.Dungeon = Dungeon;
    RG.Room    = Room;
})(window.RG);
