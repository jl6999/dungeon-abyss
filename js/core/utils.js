(function(RG) {
    RG.Utils = {
        _uidCounter: 0,

        uid() { return ++this._uidCounter; },

        clamp(val, min, max) { return Math.max(min, Math.min(max, val)); },

        rand(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; },

        randFloat(min, max) { return Math.random() * (max - min) + min; },

        randomChoice(arr) { return arr[Math.floor(Math.random() * arr.length)]; },

        // Weighted random: weights array must sum to ~1 (or will normalize)
        weightedRandom(options, weights) {
            let sum = weights.reduce((a, b) => a + b, 0);
            let r = Math.random() * sum;
            for (let i = 0; i < options.length; i++) {
                r -= weights[i];
                if (r <= 0) return options[i];
            }
            return options[options.length - 1];
        },

        deepClone(obj) { return JSON.parse(JSON.stringify(obj)); },

        // Lerp for smooth animations
        lerp(a, b, t) { return a + (b - a) * t; },

        // Format large numbers
        formatNum(n) {
            if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
            if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
            return n.toString();
        },

        // BFS pathfinding on dungeon tile grid
        bfsPath(tiles, sx, sy, ex, ey, maxDist) {
            const key = (x, y) => y * 1000 + x;
            const visited = new Set();
            const queue = [{ x: sx, y: sy, path: [] }];
            visited.add(key(sx, sy));
            const dirs = [{ dx: 0, dy: -1 }, { dx: 0, dy: 1 }, { dx: -1, dy: 0 }, { dx: 1, dy: 0 }];
            while (queue.length) {
                const cur = queue.shift();
                if (cur.x === ex && cur.y === ey) return cur.path;
                if (maxDist && cur.path.length >= maxDist) continue;
                for (const d of dirs) {
                    const nx = cur.x + d.dx, ny = cur.y + d.dy;
                    if (nx < 0 || ny < 0 || ny >= tiles.length || nx >= tiles[0].length) continue;
                    if (tiles[ny][nx] === 0) continue;
                    const k = key(nx, ny);
                    if (visited.has(k)) continue;
                    visited.add(k);
                    queue.push({ x: nx, y: ny, path: [...cur.path, { x: nx, y: ny }] });
                }
            }
            return null;
        },

        // BFS flood-fill count (for connectivity check)
        bfsCount(tiles, sx, sy) {
            const key = (x, y) => y * 1000 + x;
            const visited = new Set();
            const queue = [{ x: sx, y: sy }];
            visited.add(key(sx, sy));
            const dirs = [{ dx: 0, dy: -1 }, { dx: 0, dy: 1 }, { dx: -1, dy: 0 }, { dx: 1, dy: 0 }];
            while (queue.length) {
                const cur = queue.shift();
                for (const d of dirs) {
                    const nx = cur.x + d.dx, ny = cur.y + d.dy;
                    if (nx < 0 || ny < 0 || ny >= tiles.length || nx >= tiles[0].length) continue;
                    if (tiles[ny][nx] === 0) continue;
                    const k = key(nx, ny);
                    if (visited.has(k)) continue;
                    visited.add(k);
                    queue.push({ x: nx, y: ny });
                }
            }
            return visited.size;
        },

        // Distance between two points
        dist(x1, y1, x2, y2) {
            return Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
        },

        manhattanDist(x1, y1, x2, y2) {
            return Math.abs(x2 - x1) + Math.abs(y2 - y1);
        },

        // Shuffle array in place
        shuffle(arr) {
            for (let i = arr.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [arr[i], arr[j]] = [arr[j], arr[i]];
            }
            return arr;
        },

        // XP required for next level
        xpForLevel(level) {
            return Math.floor(100 * Math.pow(level, 1.4));
        }
    };
})(window.RG);
