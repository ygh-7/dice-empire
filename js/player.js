class Player {
    constructor(id, name, type, color) {
        this.id = id;
        this.name = name;
        this.type = type; // 'human', 'ai-easy', 'ai-normal', 'ai-hard'
        this.color = color;
        this.gold = 2000;
        this.position = 0;
        this.laps = 0;
        this.hp = 100;
        this.maxHp = 100;
        this.properties = []; // 拥有的地产ID列表
        this.items = []; // 道具
        this.buffs = []; // Buff/Debuff列表
        this.skipTurn = false;
        this.eliminated = false;
        this.shield = 0;
        this.fragments = 0; // 骰子碎片
        this.diceFaces = [1, 2, 3, 4, 5, 6]; // 可定制的骰子面
        this.diceSpecial = [null, null, null, null, null, null]; // 特殊效果
        this.totalAsset = 0;
    }

    addGold(amount) {
        this.gold += amount;
        if (this.gold < 0) this.gold = 0;
        this.updateAsset();
        return amount;
    }

    canAfford(amount) {
        // 破产保护buff
        const protection = this.buffs.find(b => b.type === 'bankruptcy_protection');
        if (protection && this.gold - amount < 100) {
            return false;
        }
        return this.gold >= amount;
    }

    pay(amount) {
        const protection = this.buffs.find(b => b.type === 'bankruptcy_protection');
        if (protection) {
            amount = Math.min(amount, this.gold - 100);
            if (amount < 0) amount = 0;
        }
        this.gold -= amount;
        if (this.gold < 0) this.gold = 0;
        this.updateAsset();
        return amount;
    }

    addBuff(type, duration, value = null) {
        const existing = this.buffs.find(b => b.type === type);
        if (existing) {
            existing.duration = Math.max(existing.duration, duration);
            if (value !== null) existing.value = value;
        } else {
            this.buffs.push({ type, duration, value });
        }
    }

    removeBuff(type) {
        this.buffs = this.buffs.filter(b => b.type !== type);
    }

    hasBuff(type) {
        return this.buffs.some(b => b.type === type);
    }

    tickBuffs() {
        this.buffs.forEach(b => {
            if (b.duration > 0) b.duration--;
        });
        this.buffs = this.buffs.filter(b => b.duration !== 0);
    }

    addItem(itemId) {
        const existing = this.items.find(i => i.id === itemId);
        if (existing) {
            existing.count++;
        } else {
            this.items.push({ id: itemId, count: 1 });
        }
    }

    removeItem(itemId) {
        const item = this.items.find(i => i.id === itemId);
        if (item) {
            item.count--;
            if (item.count <= 0) {
                this.items = this.items.filter(i => i.id !== itemId);
            }
            return true;
        }
        return false;
    }

    hasItem(itemId) {
        return this.items.some(i => i.id === itemId && i.count > 0);
    }

    updateAsset() {
        let propertyValue = 0;
        if (window.game && window.game.board) {
            this.properties.forEach(tileId => {
                const tile = window.game.board.tiles[tileId];
                if (tile && tile.owner === this.id) {
                    propertyValue += tile.price * (0.5 + tile.level * 0.5);
                }
            });
        }
        this.totalAsset = this.gold + propertyValue;
    }

    getPropertyGroups() {
        const groups = {};
        if (window.game && window.game.board) {
            this.properties.forEach(tileId => {
                const tile = window.game.board.tiles[tileId];
                if (tile && tile.owner === this.id) {
                    if (!groups[tile.group]) groups[tile.group] = [];
                    groups[tile.group].push(tileId);
                }
            });
        }
        return groups;
    }

    completeLap(lapBonus = 200) {
        this.laps++;
        const actualBonus = Math.floor(lapBonus * (1 + this.laps * 0.1));
        this.addGold(actualBonus);
        return actualBonus;
    }

    takeDamage(amount) {
        this.hp -= amount;
        if (this.hp <= 0) {
            this.hp = 0;
            return true; // 濒死
        }
        return false;
    }

    heal(amount) {
        this.hp = Math.min(this.maxHp, this.hp + amount);
    }

    toJSON() {
        return {
            id: this.id,
            name: this.name,
            type: this.type,
            color: this.color,
            gold: this.gold,
            position: this.position,
            laps: this.laps,
            hp: this.hp,
            maxHp: this.maxHp,
            properties: this.properties,
            items: this.items,
            buffs: this.buffs,
            skipTurn: this.skipTurn,
            eliminated: this.eliminated,
            shield: this.shield,
            fragments: this.fragments,
            diceFaces: this.diceFaces,
            diceSpecial: this.diceSpecial
        };
    }

    static fromJSON(data) {
        const player = new Player(data.id, data.name, data.type, data.color);
        Object.assign(player, data);
        return player;
    }
}

// 玩家颜色配置
const PLAYER_COLORS = [
    '#00f0ff', // 青色
    '#ff00a0', // 粉色
    '#2ed573', // 绿色
    '#ffd700'  // 金色
];

const PLAYER_TOKENS = ['🔵', '🔴', '🟢', '🟡'];
