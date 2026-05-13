(function(RG) {
    class Item {
        constructor(config) {
            this.id          = RG.Utils.uid();
            this.name        = config.name || 'Unknown Item';
            this.slot        = config.slot;
            this.rarity      = config.rarity !== undefined ? config.rarity : 0;
            this.stats       = config.stats || [];   // Array<{key, value}>
            this.emoji       = config.emoji || '❓';
            this.floorFound  = config.floorFound || 1;
            this.isExcalibur = config.isExcalibur || false;
            this.offhandType = config.offhandType || null; // 'weapon' | 'shield' for offhand
        }

        // Returns flat stat object for easy arithmetic
        getStatMap() {
            const map = {};
            for (const s of this.stats) {
                map[s.key] = (map[s.key] || 0) + s.value;
            }
            return map;
        }

        getRarityName() {
            return RG.CONST.RARITY_NAMES[this.rarity] || 'Normal';
        }

        getRarityColor() {
            return RG.CONST.RARITY_COLORS[this.rarity] || '#aaa';
        }

        getSellValue() {
            return RG.CONST.itemSellValue(this.rarity, this.floorFound);
        }

        isMythic() {
            return this.rarity === 5;
        }

        getSlotLabel() {
            let label = RG.CONST.SLOT_LABELS[this.slot] || this.slot;
            if (this.slot === 'offhand' && this.offhandType) {
                label += ` (${this.offhandType === 'shield' ? 'Shield' : 'Weapon'})`;
            }
            return label;
        }

        serialize() {
            return {
                id: this.id,
                name: this.name,
                slot: this.slot,
                rarity: this.rarity,
                stats: this.stats.map(s => ({ ...s })),
                emoji: this.emoji,
                floorFound: this.floorFound,
                isExcalibur: this.isExcalibur,
                offhandType: this.offhandType
            };
        }

        static deserialize(data) {
            const item = new Item(data);
            item.id = data.id;
            return item;
        }
    }

    RG.Item = Item;
})(window.RG);
