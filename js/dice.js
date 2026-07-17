// 骰子系统
const DiceSystem = {
    roll(player) {
        // 检查骰子掌控buff
        let dice1, dice2;
        
        if (player && player.hasBuff('dice_control')) {
            // 可以自选点数 - 这里简化为平均点数
            dice1 = 4;
            dice2 = 3;
            player.removeBuff('dice_control');
        } else if (player && player.diceFaces) {
            dice1 = this.rollCustomDice(player.diceFaces, player.diceSpecial);
            dice2 = this.rollCustomDice(player.diceFaces, player.diceSpecial);
        } else {
            dice1 = Math.floor(Math.random() * 6) + 1;
            dice2 = Math.floor(Math.random() * 6) + 1;
        }

        const total = dice1 + dice2;
        const isDouble = dice1 === dice2;

        return {
            dice1,
            dice2,
            total,
            isDouble,
            special1: player ? player.diceSpecial[dice1 - 1] : null,
            special2: player ? player.diceSpecial[dice2 - 1] : null
        };
    },

    rollCustomDice(faces, special) {
        const idx = Math.floor(Math.random() * 6);
        return faces[idx];
    },

    animateDice(dice1, dice2, duration = 1000, callback) {
        const diceEl1 = document.getElementById('dice1');
        const diceEl2 = document.getElementById('dice2');
        const resultEl = document.getElementById('dice-result');

        diceEl1.classList.add('rolling');
        diceEl2.classList.add('rolling');
        resultEl.textContent = '摇骰子中...';

        // 播放屏幕震动效果
        document.body.style.animation = 'none';
        document.body.offsetHeight; // 触发重排
        document.body.style.animation = 'screenShake 0.5s ease-in-out';

        setTimeout(() => {
            diceEl1.classList.remove('rolling');
            diceEl2.classList.remove('rolling');

            this.setDiceFace(diceEl1, dice1);
            this.setDiceFace(diceEl2, dice2);

            const isDouble = dice1 === dice2;
            resultEl.textContent = `${dice1} + ${dice2} = ${dice1 + dice2}${isDouble ? ' (双骰!)' : ''}`;

            if (callback) callback();
        }, duration);
    },

    setDiceFace(diceEl, value) {
        // 根据点数设置3D骰子的旋转
        const rotations = {
            1: 'rotateX(0deg) rotateY(0deg)',
            6: 'rotateX(180deg) rotateY(0deg)',
            3: 'rotateY(-90deg)',
            4: 'rotateY(90deg)',
            5: 'rotateX(-90deg)',
            2: 'rotateX(90deg)'
        };
        diceEl.style.transform = rotations[value] || rotations[1];
    },

    getSpecialEffect(value, player) {
        if (!player || !player.diceSpecial) return null;
        const idx = player.diceFaces.indexOf(value);
        if (idx >= 0) return player.diceSpecial[idx];
        return null;
    },

    // 骰子面改造
    upgradeFace(player, faceIndex, newValue, special) {
        if (player.fragments >= 5) {
            player.fragments -= 5;
            player.diceFaces[faceIndex] = newValue;
            player.diceSpecial[faceIndex] = special;
            return true;
        }
        return false;
    }
};

// 添加屏幕震动动画
const style = document.createElement('style');
style.textContent = `
    @keyframes screenShake {
        0%, 100% { transform: translate(0, 0); }
        10% { transform: translate(-2px, -2px); }
        20% { transform: translate(2px, 2px); }
        30% { transform: translate(-2px, 2px); }
        40% { transform: translate(2px, -2px); }
        50% { transform: translate(-1px, 1px); }
        60% { transform: translate(1px, -1px); }
        70% { transform: translate(-1px, -1px); }
        80% { transform: translate(1px, 1px); }
        90% { transform: translate(0, 0); }
    }
`;
document.head.appendChild(style);
