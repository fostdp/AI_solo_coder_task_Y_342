const canvas = document.getElementById('grinderCanvas');
const ctx = canvas.getContext('2d');
const curveCanvas = document.getElementById('finenessCurve');
const curveCtx = curveCanvas ? curveCanvas.getContext('2d') : null;

const processingFramework = new AncientMedicineProcessingFramework({
    initialGrooveDepth: 10,
    minGrooveDepth: 1,
    criticalSpeed: 2.5,
    gravity: 9.8,
    baseFriction: 0.6,
    grooveWearRate: 0.001,
    initialFineness: 100
});

const config = {
    trackLength: 600,
    trackY: 380,
    trackHeight: 40,
    wheelRadius: 60,
    wheelWidth: 30,
    startX: 150,
    maxGrooveDepth: 10,
    minGrooveDepth: 1
};

const uiState = {
    isRunning: false,
    isPaused: false,
    herbs: [],
    particles: [],
    smokeParticles: [],
    dustParticles: [],
    lastTime: 0,
    animationId: null,
    selectedParamsId: null,
    processingStartTime: null,
    shakeAmount: 0,
    grooveSliderDragging: false
};

class Particle {
    constructor(x, y, size, color, type) {
        this.x = x;
        this.y = y;
        this.size = size;
        this.originalSize = size;
        this.color = color;
        this.vx = (Math.random() - 0.5) * (type === 'debris' ? 3 : 0.5);
        this.vy = type === 'debris' ? -Math.random() * 3 : -Math.random() * 1;
        this.life = 1;
        this.isGround = false;
        this.type = type || 'powder';
        this.rotation = Math.random() * Math.PI * 2;
        this.rotSpeed = (Math.random() - 0.5) * 0.2;
    }

    update(finenessFactor) {
        if (!this.isGround) {
            this.x += this.vx;
            this.y += this.vy;
            this.rotation += this.rotSpeed;

            if (this.type === 'debris') {
                this.vy += 0.15;
                this.vx *= 0.99;
            } else if (this.type === 'smoke') {
                this.vy -= 0.02;
                this.vx += (Math.random() - 0.5) * 0.1;
                this.life -= 0.015;
            } else {
                this.vy += 0.05;
            }

            if (this.type !== 'smoke' && this.y >= config.trackY - 5) {
                this.y = config.trackY - 5;
                this.vy = 0;
                this.vx *= 0.9;
                this.isGround = true;
            }

            if (this.type !== 'smoke') {
                this.life -= 0.005;
            }
            if (this.life <= 0 && this.type !== 'smoke') {
                this.isGround = true;
                this.size = this.originalSize * (0.3 + 0.7 * finenessFactor);
            }
        }
    }

    draw(ctx) {
        ctx.save();
        if (this.type === 'smoke') {
            ctx.globalAlpha = this.life * 0.3;
            ctx.fillStyle = this.color;
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size * (2 - this.life), 0, Math.PI * 2);
            ctx.fill();
        } else if (this.type === 'debris') {
            ctx.globalAlpha = this.life;
            ctx.fillStyle = this.color;
            ctx.translate(this.x, this.y);
            ctx.rotate(this.rotation);
            ctx.fillRect(-this.size / 2, -this.size / 2, this.size, this.size);
        } else {
            ctx.globalAlpha = this.isGround ? 0.8 : this.life;
            ctx.fillStyle = this.color;
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }
}

class Herb {
    constructor(x, y, size, color) {
        this.x = x;
        this.y = y;
        this.size = size;
        this.originalSize = size;
        this.crushLevel = 0;
        this.color = color || this.getRandomHerbColor();
        this.shakeX = 0;
        this.shakeY = 0;
        this.isNearWheel = false;
    }

    getRandomHerbColor() {
        const colors = [
            '#8B7355', '#A0522D', '#6B8E23', '#556B2F',
            '#9ACD32', '#7CFC00', '#DAA520', '#B8860B'
        ];
        return colors[Math.floor(Math.random() * colors.length)];
    }

    crush(pressure, shearFactor) {
        const effectivePressure = pressure * shearFactor;
        const crushAmount = effectivePressure * 0.001;
        this.crushLevel = Math.min(1, this.crushLevel + crushAmount);
        this.size = this.originalSize * (1 - 0.7 * this.crushLevel);
        return this.crushLevel;
    }

    setNearWheel(isNear) {
        this.isNearWheel = isNear;
        if (isNear) {
            this.shakeX = (Math.random() - 0.5) * 3;
            this.shakeY = (Math.random() - 0.5) * 2;
        } else {
            this.shakeX *= 0.9;
            this.shakeY *= 0.9;
        }
    }

    draw(ctx) {
        ctx.save();
        ctx.fillStyle = this.color;
        ctx.globalAlpha = 0.9;

        const drawX = this.x + this.shakeX;
        const drawY = this.y + this.shakeY;

        const segments = Math.max(3, Math.floor(6 - this.crushLevel * 4));

        if (this.crushLevel < 0.3) {
            ctx.beginPath();
            for (let i = 0; i < segments; i++) {
                const angle = (i / segments) * Math.PI * 2;
                const radius = this.size * (0.8 + Math.random() * 0.4);
                const px = drawX + Math.cos(angle) * radius;
                const py = drawY + Math.sin(angle) * radius * 0.7;
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = 'rgba(0,0,0,0.2)';
            ctx.lineWidth = 1;
            ctx.stroke();
        } else if (this.crushLevel < 0.7) {
            const chunks = Math.floor(3 + this.crushLevel * 5);
            for (let i = 0; i < chunks; i++) {
                const offsetX = (Math.random() - 0.5) * this.originalSize * 0.5;
                const offsetY = (Math.random() - 0.5) * this.originalSize * 0.3;
                ctx.beginPath();
                ctx.arc(
                    drawX + offsetX,
                    drawY + offsetY,
                    this.size * (0.3 + Math.random() * 0.4),
                    0, Math.PI * 2
                );
                ctx.fill();
            }
        } else {
            const dustParticles = Math.floor(10 + this.crushLevel * 20);
            for (let i = 0; i < dustParticles; i++) {
                const offsetX = (Math.random() - 0.5) * this.originalSize * 0.8;
                const offsetY = (Math.random() - 0.5) * this.originalSize * 0.4;
                ctx.beginPath();
                ctx.arc(
                    drawX + offsetX,
                    drawY + offsetY,
                    this.size * (0.05 + Math.random() * 0.15),
                    0, Math.PI * 2
                );
                ctx.fill();
            }
        }

        ctx.restore();
    }
}

function initHerbs() {
    uiState.herbs = [];
    const herbCount = 25;
    const herbColor = processingFramework.currentHerb ? processingFramework.currentHerb.color : null;

    for (let i = 0; i < herbCount; i++) {
        const x = config.startX + 50 + Math.random() * (config.trackLength - 100);
        const y = config.trackY - 15 - Math.random() * 10;
        const size = 15 + Math.random() * 20;
        uiState.herbs.push(new Herb(x, y, size, herbColor));
    }
}

function createParticles(x, y, count, color, type) {
    for (let i = 0; i < count; i++) {
        if (type === 'smoke') {
            uiState.smokeParticles.push(new Particle(
                x + (Math.random() - 0.5) * 30,
                y - Math.random() * 20,
                3 + Math.random() * 5,
                'rgba(200, 180, 150, 0.5)',
                'smoke'
            ));
        } else if (type === 'debris') {
            uiState.particles.push(new Particle(
                x + (Math.random() - 0.5) * 10,
                y,
                2 + Math.random() * 4,
                color || '#8B7355',
                'debris'
            ));
        } else {
            uiState.particles.push(new Particle(
                x + (Math.random() - 0.5) * 20,
                y,
                1 + Math.random() * 3,
                color || '#D2B48C',
                'powder'
            ));
        }
    }
}

function updateHerbsUnderWheel() {
    const wheelCenterX = config.startX + processingFramework.state.wheelPosition;
    const wheelLeft = wheelCenterX - config.wheelWidth / 2;
    const wheelRight = wheelCenterX + config.wheelWidth / 2;

    const grindingForce = processingFramework.results.grindingForce;
    const shearFactor = processingFramework.results.shearFactor;

    uiState.herbs.forEach(herb => {
        const nearWheel = herb.x >= wheelLeft - 30 && herb.x <= wheelRight + 30;
        herb.setNearWheel(nearWheel);

        if (herb.x >= wheelLeft - 10 && herb.x <= wheelRight + 10) {
            const distance = Math.abs(herb.x - wheelCenterX);
            const pressure = grindingForce * (1 - distance / (config.wheelWidth / 2 + 10));

            if (pressure > 0) {
                const crushLevel = herb.crush(pressure, shearFactor);

                if (crushLevel > 0.5 && Math.random() < 0.4) {
                    createParticles(herb.x, herb.y, 3, herb.color, 'debris');
                }
                if (crushLevel > 0.3 && Math.random() < 0.2) {
                    createParticles(herb.x, herb.y, 2, herb.color, 'powder');
                }
                if (crushLevel > 0.6 && Math.random() < 0.1) {
                    createParticles(wheelCenterX, config.trackY - config.wheelRadius - 20, 1, null, 'smoke');
                }
            }
        }
    });
}

function drawTrack() {
    ctx.save();

    const grooveDepthRatio = (config.maxGrooveDepth - processingFramework.state.grooveDepth) / (config.maxGrooveDepth - config.minGrooveDepth);
    const grooveDepthDisplay = 5 + grooveDepthRatio * 10;

    const trackGradient = ctx.createLinearGradient(
        config.startX, config.trackY - config.trackHeight / 2,
        config.startX, config.trackY + config.trackHeight / 2
    );
    trackGradient.addColorStop(0, '#654321');
    trackGradient.addColorStop(0.3, '#8B7355');
    trackGradient.addColorStop(0.7, '#6B4423');
    trackGradient.addColorStop(1, '#4a3728');

    ctx.fillStyle = trackGradient;
    ctx.beginPath();
    ctx.moveTo(config.startX, config.trackY - config.trackHeight / 2);
    ctx.lineTo(config.startX + config.trackLength, config.trackY - config.trackHeight / 2);
    ctx.quadraticCurveTo(
        config.startX + config.trackLength + 30, config.trackY,
        config.startX + config.trackLength, config.trackY + config.trackHeight / 2
    );
    ctx.lineTo(config.startX, config.trackY + config.trackHeight / 2);
    ctx.quadraticCurveTo(
        config.startX - 30, config.trackY,
        config.startX, config.trackY - config.trackHeight / 2
    );
    ctx.fill();

    ctx.fillStyle = '#3d2517';
    ctx.beginPath();
    ctx.moveTo(config.startX + 20, config.trackY - grooveDepthDisplay);
    ctx.quadraticCurveTo(
        config.startX + config.trackLength / 2, config.trackY - grooveDepthDisplay - 4,
        config.startX + config.trackLength - 20, config.trackY - grooveDepthDisplay
    );
    ctx.lineTo(config.startX + config.trackLength - 20, config.trackY);
    ctx.lineTo(config.startX + 20, config.trackY);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(139, 90, 43, 0.4)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 15; i++) {
        const y = config.trackY - grooveDepthDisplay + 2 + i * (grooveDepthDisplay / 15);
        ctx.beginPath();
        ctx.moveTo(config.startX + 25, y);
        ctx.lineTo(config.startX + config.trackLength - 25, y);
        ctx.stroke();
    }

    ctx.strokeStyle = '#3d2817';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(config.startX, config.trackY - config.trackHeight / 2);
    ctx.lineTo(config.startX + config.trackLength, config.trackY - config.trackHeight / 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 215, 0, 0.15)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
        const y = config.trackY - config.trackHeight / 2 + 5 + i * 5;
        ctx.beginPath();
        ctx.moveTo(config.startX + 10, y);
        ctx.lineTo(config.startX + config.trackLength - 10, y);
        ctx.stroke();
    }

    ctx.fillStyle = '#5a3a1a';
    ctx.fillRect(config.startX - 15, config.trackY - config.trackHeight, 15, config.trackHeight * 2 + 20);
    ctx.fillRect(config.startX + config.trackLength, config.trackY - config.trackHeight, 15, config.trackHeight * 2 + 20);

    ctx.strokeStyle = '#8b6914';
    ctx.lineWidth = 2;
    ctx.strokeRect(config.startX - 15, config.trackY - config.trackHeight, 15, config.trackHeight * 2 + 20);
    ctx.strokeRect(config.startX + config.trackLength, config.trackY - config.trackHeight, 15, config.trackHeight * 2 + 20);

    ctx.restore();
}

function drawWheel() {
    ctx.save();

    const centerX = config.startX + processingFramework.state.wheelPosition;
    const centerY = config.trackY - config.wheelRadius + 5;

    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(processingFramework.state.wheelRotation);

    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 15;
    ctx.shadowOffsetY = 5;

    const wheelGradient = ctx.createRadialGradient(-10, -10, 0, 0, 0, config.wheelRadius);
    wheelGradient.addColorStop(0, '#9B8B75');
    wheelGradient.addColorStop(0.5, '#8B7355');
    wheelGradient.addColorStop(0.7, '#654321');
    wheelGradient.addColorStop(1, '#4a3728');

    ctx.fillStyle = wheelGradient;
    ctx.beginPath();
    ctx.arc(0, 0, config.wheelRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowColor = 'transparent';

    ctx.strokeStyle = '#2d1f14';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(200, 170, 100, 0.5)';
    ctx.lineWidth = 1;
    for (let r = 15; r < config.wheelRadius; r += 12) {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(255, 215, 0, 0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * 15, Math.sin(angle) * 15);
        ctx.lineTo(
            Math.cos(angle) * (config.wheelRadius - 8),
            Math.sin(angle) * (config.wheelRadius - 8)
        );
        ctx.stroke();
    }

    for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2 + 0.3;
        const r = 20 + Math.random() * 30;
        ctx.fillStyle = 'rgba(50, 30, 15, 0.3)';
        ctx.beginPath();
        ctx.arc(Math.cos(angle) * r, Math.sin(angle) * r, 2 + Math.random() * 3, 0, Math.PI * 2);
        ctx.fill();
    }

    const hubGradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 15);
    hubGradient.addColorStop(0, '#ffd700');
    hubGradient.addColorStop(0.7, '#daa520');
    hubGradient.addColorStop(1, '#b8860b');

    ctx.fillStyle = hubGradient;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#8b6914';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#8b6914';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    ctx.save();
    const handleGradient = ctx.createLinearGradient(centerX - 8, centerY - 8, centerX + 8, centerY + 92);
    handleGradient.addColorStop(0, '#5a3a1a');
    handleGradient.addColorStop(0.5, '#8B7355');
    handleGradient.addColorStop(1, '#5a3a1a');

    ctx.fillStyle = handleGradient;
    ctx.beginPath();
    ctx.roundRect(centerX - 6, centerY - 6, 12, 95, 4);
    ctx.fill();
    ctx.strokeStyle = '#3d2517';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#8B7355';
    ctx.beginPath();
    ctx.roundRect(centerX - 14, centerY + 80, 28, 18, 6);
    ctx.fill();
    ctx.strokeStyle = '#3d2517';
    ctx.lineWidth = 1;
    ctx.stroke();

    if (uiState.isRunning && !uiState.isPaused) {
        const gripOffset = Math.sin(processingFramework.state.grindingTime * 5) * 2;
        ctx.fillStyle = 'rgba(255, 215, 0, 0.3)';
        ctx.beginPath();
        ctx.arc(centerX, centerY + 89 + gripOffset, 10, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();

    ctx.save();
    ctx.fillStyle = '#ffd700';
    ctx.font = 'bold 14px Microsoft YaHei';
    ctx.textAlign = 'center';
    ctx.fillText(`${processingFramework.state.wheelWeight}kg`, centerX, centerY - config.wheelRadius - 15);

    if (processingFramework.results.isSlipping) {
        ctx.fillStyle = '#ff6b6b';
        ctx.font = 'bold 12px Microsoft YaHei';
        const slipText = `打滑 ${(processingFramework.results.slipRatio * 100).toFixed(0)}%`;
        ctx.fillText(slipText, centerX, centerY - config.wheelRadius - 35);

        for (let i = 0; i < 3; i++) {
            ctx.fillStyle = 'rgba(255, 107, 107, 0.5)';
            ctx.font = '10px Microsoft YaHei';
            ctx.fillText('〰', centerX + (Math.random() - 0.5) * 40, centerY + config.wheelRadius + 10 + i * 12);
        }
    }
    ctx.restore();
}

function drawHerbs() {
    uiState.herbs.forEach(herb => herb.draw(ctx));
}

function drawParticles() {
    uiState.particles.forEach(particle => particle.draw(ctx));
    uiState.smokeParticles.forEach(particle => particle.draw(ctx));
}

function drawBackground() {
    const bgGradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    bgGradient.addColorStop(0, '#1a0f0a');
    bgGradient.addColorStop(0.2, '#2c1810');
    bgGradient.addColorStop(0.5, '#3d2517');
    bgGradient.addColorStop(0.8, '#2c1810');
    bgGradient.addColorStop(1, '#1a0f0a');

    ctx.fillStyle = bgGradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = '#ffd700';
    ctx.font = 'bold 40px Microsoft YaHei';
    ctx.textAlign = 'center';
    ctx.fillText('中药炮制', canvas.width / 2, 70);
    ctx.font = '18px Microsoft YaHei';
    ctx.fillText('传承千年技艺', canvas.width / 2, 100);

    if (processingFramework.currentHerb) {
        ctx.globalAlpha = 0.15;
        ctx.font = 'bold 50px Microsoft YaHei';
        ctx.fillText(processingFramework.currentHerb.name, canvas.width / 2, 200);
        ctx.font = '16px Microsoft YaHei';
        ctx.fillText(processingFramework.currentHerb.source, canvas.width / 2, 230);
    }
    ctx.restore();

    ctx.save();
    ctx.fillStyle = 'rgba(139, 90, 43, 0.2)';
    ctx.fillRect(0, config.trackY + config.trackHeight / 2, canvas.width, canvas.height);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = 'rgba(26, 15, 10, 0.6)';
    ctx.beginPath();
    ctx.moveTo(0, config.trackY + config.trackHeight / 2 + 5);
    ctx.quadraticCurveTo(canvas.width / 2, config.trackY + config.trackHeight / 2 + 20, canvas.width, config.trackY + config.trackHeight / 2 + 5);
    ctx.lineTo(canvas.width, canvas.height);
    ctx.lineTo(0, canvas.height);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

function drawPowderLayer() {
    const finenessFactor = 1 - (processingFramework.results.fineness / processingFramework.config.initialFineness);

    if (finenessFactor > 0.05) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.8, finenessFactor * 0.7);

        const powderColor = processingFramework.currentHerb ? processingFramework.currentHerb.color : '#D2B48C';
        const powderGradient = ctx.createLinearGradient(
            config.startX, config.trackY,
            config.startX, config.trackY + 8
        );
        powderGradient.addColorStop(0, powderColor);
        powderGradient.addColorStop(1, '#C4A882');

        ctx.fillStyle = powderGradient;
        ctx.fillRect(
            config.startX + 20,
            config.trackY - 3,
            config.trackLength - 40,
            3 + 5 * finenessFactor
        );

        if (finenessFactor > 0.3) {
            ctx.globalAlpha = (finenessFactor - 0.3) * 0.3;
            for (let i = 0; i < 20; i++) {
                const px = config.startX + 30 + Math.random() * (config.trackLength - 60);
                const py = config.trackY - 8 - Math.random() * 5;
                const ps = 0.5 + Math.random() * 1.5;
                ctx.beginPath();
                ctx.arc(px, py, ps, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        ctx.restore();
    }
}

function drawGrooveDepthIndicator() {
    ctx.save();
    const x = config.startX + config.trackLength + 35;
    const y = config.trackY - 30;
    const height = 60;
    const depth = processingFramework.state.grooveDepth;
    const ratio = depth / processingFramework.config.initialGrooveDepth;

    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(x - 5, y - 5, 30, height + 10);
    ctx.strokeStyle = '#8b5a2b';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 5, y - 5, 30, height + 10);

    const fillColor = ratio > 0.5 ? '#4caf50' : ratio > 0.3 ? '#ff9800' : '#f44336';
    ctx.fillStyle = fillColor;
    ctx.fillRect(x, y + height * (1 - ratio), 20, height * ratio);

    ctx.strokeStyle = '#8b5a2b';
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= 4; i++) {
        const tickY = y + (height * i) / 4;
        ctx.beginPath();
        ctx.moveTo(x - 5, tickY);
        ctx.lineTo(x, tickY);
        ctx.stroke();
    }

    ctx.fillStyle = '#c9a66b';
    ctx.font = '9px Microsoft YaHei';
    ctx.textAlign = 'center';
    ctx.fillText(depth.toFixed(1), x + 10, y - 10);
    ctx.fillText('mm', x + 10, y + height + 18);

    ctx.restore();
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    drawBackground();
    drawTrack();
    drawPowderLayer();
    drawHerbs();
    drawParticles();
    drawWheel();
    drawGrooveDepthIndicator();
}

function drawFinenessCurve() {
    if (!curveCtx) return;
    const cCanvas = curveCanvas;
    const cCtx = curveCtx;
    const history = processingFramework.getFinenessHistory();

    cCtx.clearRect(0, 0, cCanvas.width, cCanvas.height);

    cCtx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    cCtx.fillRect(0, 0, cCanvas.width, cCanvas.height);

    const padding = { top: 25, right: 50, bottom: 30, left: 50 };
    const chartW = cCanvas.width - padding.left - padding.right;
    const chartH = cCanvas.height - padding.top - padding.bottom;

    cCtx.strokeStyle = 'rgba(139, 90, 43, 0.3)';
    cCtx.lineWidth = 0.5;
    for (let i = 0; i <= 5; i++) {
        const y = padding.top + (chartH * i) / 5;
        cCtx.beginPath();
        cCtx.moveTo(padding.left, y);
        cCtx.lineTo(padding.left + chartW, y);
        cCtx.stroke();

        cCtx.fillStyle = '#8b7355';
        cCtx.font = '9px Microsoft YaHei';
        cCtx.textAlign = 'right';
        cCtx.fillText(Math.round(100 - i * 20), padding.left - 5, y + 3);
    }

    cCtx.fillStyle = '#8b7355';
    cCtx.font = '9px Microsoft YaHei';
    cCtx.textAlign = 'center';
    cCtx.fillText('时间(s)', padding.left + chartW / 2, cCanvas.height - 5);
    cCtx.fillText('细度(μm)', 12, padding.top + chartH / 2);

    if (history.length < 2) {
        cCtx.fillStyle = '#8b7355';
        cCtx.font = '12px Microsoft YaHei';
        cCtx.textAlign = 'center';
        cCtx.fillText('开始研磨以生成曲线', cCanvas.width / 2, cCanvas.height / 2);
        return;
    }

    const maxTime = history[history.length - 1].time;
    const minTime = history[0].time;
    const timeRange = Math.max(maxTime - minTime, 1);

    function drawLine(data, key, color, label) {
        cCtx.strokeStyle = color;
        cCtx.lineWidth = 2;
        cCtx.beginPath();
        data.forEach((point, i) => {
            const x = padding.left + ((point.time - minTime) / timeRange) * chartW;
            const y = padding.top + (1 - point[key] / 100) * chartH;
            if (i === 0) cCtx.moveTo(x, y);
            else cCtx.lineTo(x, y);
        });
        cCtx.stroke();

        cCtx.fillStyle = color;
        cCtx.font = 'bold 9px Microsoft YaHei';
        cCtx.textAlign = 'left';
        const lastPoint = data[data.length - 1];
        const lastX = padding.left + ((lastPoint.time - minTime) / timeRange) * chartW;
        const lastY = padding.top + (1 - lastPoint[key] / 100) * chartH;
        cCtx.fillText(label + ': ' + lastPoint[key].toFixed(1), lastX + 5, lastY + 3);
    }

    drawLine(history, 'fineness', '#ff6b6b', '细度');
    drawLine(history, 'uniformity', '#4caf50', '均匀度');

    if (processingFramework.currentHerb) {
        const targetF = processingFramework.currentHerb.targetFineness;
        const targetY = padding.top + (1 - targetF / 100) * chartH;
        cCtx.strokeStyle = '#ffd700';
        cCtx.lineWidth = 1;
        cCtx.setLineDash([5, 5]);
        cCtx.beginPath();
        cCtx.moveTo(padding.left, targetY);
        cCtx.lineTo(padding.left + chartW, targetY);
        cCtx.stroke();
        cCtx.setLineDash([]);

        cCtx.fillStyle = '#ffd700';
        cCtx.font = '8px Microsoft YaHei';
        cCtx.textAlign = 'left';
        cCtx.fillText(`目标: ${targetF}μm`, padding.left + chartW + 3, targetY + 3);
    }

    cCtx.fillStyle = '#c9a66b';
    cCtx.font = '9px Microsoft YaHei';
    cCtx.textAlign = 'right';
    cCtx.fillText(minTime.toFixed(1) + 's', padding.left, cCanvas.height - padding.bottom + 15);
    cCtx.fillText(maxTime.toFixed(1) + 's', padding.left + chartW, cCanvas.height - padding.bottom + 15);
}

function update(deltaTime) {
    if (!uiState.isRunning || uiState.isPaused) return;

    processingFramework.updateGrinding(deltaTime, config.trackLength, config.wheelWidth);

    updateHerbsUnderWheel();

    const finenessFactor = processingFramework.results.fineness / processingFramework.config.initialFineness;
    uiState.particles.forEach(particle => particle.update(finenessFactor));
    uiState.particles = uiState.particles.filter(p => p.life > 0 || p.isGround);
    uiState.smokeParticles.forEach(particle => particle.update(finenessFactor));
    uiState.smokeParticles = uiState.smokeParticles.filter(p => p.life > 0);

    const effectiveSpeed = processingFramework.state.pushPullSpeed * (1 - processingFramework.results.slipRatio * 0.5);
    if (Math.random() < 0.3 * effectiveSpeed) {
        const wheelCenterX = config.startX + processingFramework.state.wheelPosition;
        createParticles(wheelCenterX, config.trackY - 10, 1, null, 'powder');
    }

    if (Math.random() < 0.05 * effectiveSpeed) {
        const wheelCenterX = config.startX + processingFramework.state.wheelPosition;
        createParticles(wheelCenterX, config.trackY - config.wheelRadius, 1, null, 'smoke');
    }

    updateUI();
}

function updateUI() {
    const results = processingFramework.results;
    const state = processingFramework.state;

    document.getElementById('positionValue').textContent = (state.wheelPosition / 100).toFixed(2) + ' m';
    const angularVelocity = (state.pushPullSpeed / (config.wheelRadius / 100) * state.direction * (1 - results.slipRatio * 0.5));
    document.getElementById('rotationValue').textContent = angularVelocity.toFixed(2) + ' rad/s';
    document.getElementById('timeValue').textContent = state.grindingTime.toFixed(2) + ' s';
    document.getElementById('finenessValue').textContent = results.fineness.toFixed(2);
    document.getElementById('uniformityValue').textContent = results.uniformity.toFixed(2);
    document.getElementById('forceValue').textContent = results.grindingForce.toFixed(2);
    document.getElementById('workValue').textContent = results.workDone.toFixed(2);

    const finenessPercent = ((processingFramework.config.initialFineness - results.fineness) / processingFramework.config.initialFineness) * 100;
    document.getElementById('finenessBar').style.width = finenessPercent + '%';
    document.getElementById('uniformityBar').style.width = results.uniformity + '%';

    document.getElementById('grooveValue').textContent = state.grooveDepth.toFixed(2);
    document.getElementById('shearValue').textContent = (results.shearFactor * 100).toFixed(1) + '%';
    document.getElementById('effectiveFrictionValue').textContent = results.effectiveFriction.toFixed(3);

    if (results.isSlipping) {
        document.getElementById('slipIndicator').style.display = 'block';
        document.getElementById('slipValue').textContent = (results.slipRatio * 100).toFixed(1) + '%';
    } else {
        document.getElementById('slipIndicator').style.display = 'none';
    }

    updateSizeDistributionDisplay();
    updateQualityMetricsDisplay();
    updateTraditionalAdviceDisplay();
    updateHerbInfoDisplay();
    drawFinenessCurve();
}

function updateSizeDistributionDisplay() {
    const dist = processingFramework.results.sizeDistribution;
    const container = document.getElementById('sizeDistribution');

    const colors = ['#8b4513', '#a0522d', '#cd853f', '#daa520', '#ffd700'];

    container.innerHTML = Object.entries(dist).map(([range, percent], index) => `
        <div class="distribution-row">
            <span class="dist-label">${range}</span>
            <div class="dist-bar-container">
                <div class="dist-bar" style="width: ${percent}%; background: ${colors[index]};"></div>
            </div>
            <span class="dist-percent">${percent.toFixed(1)}%</span>
        </div>
    `).join('');
}

function updateQualityMetricsDisplay() {
    const metrics = processingFramework.getProcessingQualityMetrics();
    const container = document.getElementById('qualityMetrics');

    if (!container) return;

    container.innerHTML = `
        <div class="quality-overall" style="text-align: center; padding: 10px; margin-bottom: 10px; background: rgba(0,0,0,0.3); border-radius: 8px;">
            <div style="font-size: 2em; font-weight: bold; color: ${metrics.grade.color};">${metrics.grade.grade}</div>
            <div style="font-size: 0.9em; color: #ffd700;">综合评分: ${metrics.overallScore}</div>
        </div>
        <div class="quality-item">
            <span>细度评分</span>
            <span>${metrics.finenessScore}</span>
        </div>
        <div class="quality-item">
            <span>均匀度评分</span>
            <span>${metrics.uniformityScore}</span>
        </div>
        <div class="quality-item">
            <span>效率评分</span>
            <span>${metrics.efficiencyScore}</span>
        </div>
        <div class="quality-item">
            <span>磨损评分</span>
            <span>${metrics.wearScore}</span>
        </div>
        <div class="quality-item">
            <span>药材评分</span>
            <span>${metrics.herbScore}</span>
        </div>
    `;
}

function updateTraditionalAdviceDisplay() {
    const advice = processingFramework.getTraditionalMedicineAdvice();
    const container = document.getElementById('traditionalAdvice');

    if (!container) return;

    if (advice.length === 0) {
        container.innerHTML = '<p style="color: #8b7355; text-align: center; padding: 10px;">暂无建议</p>';
        return;
    }

    container.innerHTML = advice.map(item => `
        <div class="advice-item advice-${item.type}" style="padding: 10px; margin: 5px 0; background: rgba(0,0,0,0.3); border-radius: 8px; border-left: 3px solid ${
            item.type === 'warning' ? '#ff6b6b' : item.type === 'success' ? '#4ecdc4' : '#45b7d1'
        };">
            <div style="font-weight: bold; color: #ffd700; margin-bottom: 5px;">${item.title}</div>
            <div style="font-size: 0.85em; line-height: 1.5;">${item.content}</div>
        </div>
    `).join('');
}

function updateHerbInfoDisplay() {
    const container = document.getElementById('herbInfo');
    if (!container) return;

    const herb = processingFramework.currentHerb;
    if (!herb) {
        container.innerHTML = '<p style="color: #8b7355; text-align: center; padding: 5px;">请选择药材</p>';
        return;
    }

    container.innerHTML = `
        <div style="padding: 8px; background: rgba(0,0,0,0.3); border-radius: 8px; border-left: 3px solid ${herb.color};">
            <div style="font-weight: bold; color: ${herb.color}; margin-bottom: 4px;">${herb.name} <span style="font-size: 0.8em; color: #8b7355;">${herb.category}</span></div>
            <div style="font-size: 0.8em; color: #c9a66b; line-height: 1.4;">
                硬度: ${(herb.hardness * 100).toFixed(0)}% | 湿度: ${(herb.moisture * 100).toFixed(0)}% | 目标细度: ${herb.targetFineness}μm
            </div>
            <div style="font-size: 0.75em; color: #8b7355; margin-top: 3px;">${herb.description}</div>
        </div>
    `;
}

function animate(currentTime) {
    const deltaTime = currentTime - uiState.lastTime;
    uiState.lastTime = currentTime;

    update(Math.min(deltaTime, 50));
    draw();

    uiState.animationId = requestAnimationFrame(animate);
}

function initHerbSelector() {
    const selector = document.getElementById('herbSelector');
    if (!selector) return;

    const herbs = processingFramework.getHerbDatabase();
    selector.innerHTML = '<option value="">-- 选择药材 --</option>' +
        herbs.map(herb => `<option value="${herb.id}">${herb.name} (${herb.category})</option>`).join('');

    selector.addEventListener('change', (e) => {
        if (e.target.value) {
            processingFramework.selectHerb(e.target.value);
            initHerbs();
            updateUI();
        }
    });
}

function initControls() {
    const wheelWeightSlider = document.getElementById('wheelWeight');
    const pushPullSpeedSlider = document.getElementById('pushPullSpeed');
    const frictionCoeffSlider = document.getElementById('frictionCoeff');
    const grooveDepthSlider = document.getElementById('grooveDepthSlider');

    wheelWeightSlider.addEventListener('input', (e) => {
        processingFramework.setParameter('wheelWeight', parseFloat(e.target.value));
        document.getElementById('weightValue').textContent = processingFramework.state.wheelWeight;
        updateUI();
    });

    pushPullSpeedSlider.addEventListener('input', (e) => {
        processingFramework.setParameter('pushPullSpeed', parseFloat(e.target.value));
        document.getElementById('speedValue').textContent = processingFramework.state.pushPullSpeed.toFixed(1);
        updateUI();
    });

    frictionCoeffSlider.addEventListener('input', (e) => {
        processingFramework.setParameter('frictionCoefficient', parseFloat(e.target.value));
        document.getElementById('frictionValue').textContent = processingFramework.state.frictionCoefficient.toFixed(2);
        updateUI();
    });

    if (grooveDepthSlider) {
        grooveDepthSlider.value = processingFramework.state.grooveDepth;
        grooveDepthSlider.addEventListener('input', (e) => {
            const newDepth = parseFloat(e.target.value);
            processingFramework.state.grooveDepth = newDepth;
            document.getElementById('grooveValue').textContent = newDepth.toFixed(2);
            updateUI();
        });
    }

    document.getElementById('startBtn').addEventListener('click', () => {
        if (!uiState.isRunning) {
            uiState.isRunning = true;
            uiState.isPaused = false;
            uiState.processingStartTime = Date.now();
        } else if (uiState.isPaused) {
            uiState.isPaused = false;
        }
        document.getElementById('startBtn').disabled = true;
        document.getElementById('pauseBtn').disabled = false;
    });

    document.getElementById('pauseBtn').addEventListener('click', () => {
        uiState.isPaused = true;
        document.getElementById('startBtn').disabled = false;
        document.getElementById('pauseBtn').disabled = true;
    });

    document.getElementById('resetBtn').addEventListener('click', () => {
        resetSimulation();
    });

    document.getElementById('saveParamsBtn').addEventListener('click', () => {
        showSaveParamsModal();
    });

    document.getElementById('snapshotBtn').addEventListener('click', () => {
        takeSnapshot();
    });

    document.getElementById('restoreGrooveBtn').addEventListener('click', () => {
        processingFramework.state.grooveDepth = processingFramework.config.initialGrooveDepth;
        if (grooveDepthSlider) grooveDepthSlider.value = processingFramework.config.initialGrooveDepth;
        document.getElementById('grooveValue').textContent = processingFramework.state.grooveDepth.toFixed(2);
        updateUI();
    });

    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const tab = btn.dataset.tab;
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
            btn.classList.add('active');
            document.getElementById(tab + 'Tab').classList.add('active');
        });
    });

    document.querySelector('.close-btn').addEventListener('click', () => {
        hideModal();
    });

    document.getElementById('modal').addEventListener('click', (e) => {
        if (e.target.id === 'modal') {
            hideModal();
        }
    });

    initHerbSelector();
}

function resetSimulation() {
    uiState.isRunning = false;
    uiState.isPaused = false;
    uiState.particles = [];
    uiState.smokeParticles = [];
    uiState.lastTime = performance.now();
    uiState.selectedParamsId = null;
    uiState.processingStartTime = null;

    processingFramework.reset();

    initHerbs();
    updateUI();

    document.getElementById('startBtn').disabled = false;
    document.getElementById('pauseBtn').disabled = true;
}

async function saveParams(name) {
    try {
        const response = await fetch('/api/params', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: name,
                wheel_weight: processingFramework.state.wheelWeight,
                push_pull_speed: processingFramework.state.pushPullSpeed,
                friction_coefficient: processingFramework.state.frictionCoefficient,
                initial_groove_depth: processingFramework.config.initialGrooveDepth
            })
        });
        const data = await response.json();
        if (response.ok) {
            uiState.selectedParamsId = data.id;
            alert('参数保存成功！');
            loadParams();
            hideModal();
        } else {
            alert('保存失败: ' + data.error);
        }
    } catch (err) {
        console.error('保存参数失败:', err);
        alert('保存失败');
    }
}

async function loadParams() {
    try {
        const response = await fetch('/api/params');
        const params = await response.json();
        renderParamsList(params);
    } catch (err) {
        console.error('加载参数失败:', err);
    }
}

function renderParamsList(params) {
    const list = document.getElementById('paramsList');
    if (params.length === 0) {
        list.innerHTML = '<p style="color: #8b7355; text-align: center;">暂无保存的参数</p>';
        return;
    }

    list.innerHTML = params.map(param => `
        <div class="param-item ${uiState.selectedParamsId === param.id ? 'selected' : ''}" data-id="${param.id}">
            <div class="param-name">${param.name}</div>
            <div class="param-details">
                重量: ${param.wheel_weight}kg | 速度: ${param.push_pull_speed}m/s | 摩擦: ${param.friction_coefficient}
            </div>
            <div class="param-actions">
                <button onclick="applyParam('${param.id}')">应用</button>
                <button onclick="deleteParam('${param.id}')">删除</button>
            </div>
        </div>
    `).join('');
}

window.applyParam = async function(id) {
    try {
        const response = await fetch(`/api/params/${id}`);
        const param = await response.json();
        if (response.ok) {
            processingFramework.setParameter('wheelWeight', param.wheel_weight);
            processingFramework.setParameter('pushPullSpeed', param.push_pull_speed);
            processingFramework.setParameter('frictionCoefficient', param.friction_coefficient);
            uiState.selectedParamsId = id;

            document.getElementById('wheelWeight').value = param.wheel_weight;
            document.getElementById('pushPullSpeed').value = param.push_pull_speed;
            document.getElementById('frictionCoeff').value = param.friction_coefficient;
            document.getElementById('weightValue').textContent = param.wheel_weight;
            document.getElementById('speedValue').textContent = param.push_pull_speed.toFixed(1);
            document.getElementById('frictionValue').textContent = param.friction_coefficient.toFixed(2);

            updateUI();
            loadParams();
            alert('参数已应用！');
        }
    } catch (err) {
        console.error('应用参数失败:', err);
        alert('应用失败');
    }
};

window.deleteParam = async function(id) {
    if (!confirm('确定要删除这个参数吗？')) return;
    try {
        const response = await fetch(`/api/params/${id}`, { method: 'DELETE' });
        if (response.ok) {
            if (uiState.selectedParamsId === id) {
                uiState.selectedParamsId = null;
            }
            loadParams();
            alert('删除成功！');
        }
    } catch (err) {
        console.error('删除参数失败:', err);
        alert('删除失败');
    }
};

async function takeSnapshot() {
    try {
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = 200;
        tempCanvas.height = 200;
        const tempCtx = tempCanvas.getContext('2d');

        const powderColor = processingFramework.currentHerb ? processingFramework.currentHerb.color : '#D2B48C';
        const powderGradient = tempCtx.createLinearGradient(0, 0, 0, 200);
        powderGradient.addColorStop(0, powderColor);
        powderGradient.addColorStop(1, '#C4A882');
        tempCtx.fillStyle = powderGradient;
        tempCtx.fillRect(0, 0, 200, 200);

        const finenessRatio = processingFramework.results.fineness / processingFramework.config.initialFineness;
        const particleCount = Math.floor(500 * (1 - finenessRatio));
        for (let i = 0; i < particleCount; i++) {
            const size = 1 + Math.random() * (processingFramework.results.fineness / 20);
            const gray = 180 + Math.random() * 40;
            tempCtx.fillStyle = `rgb(${gray}, ${gray * 0.85}, ${gray * 0.6})`;
            tempCtx.beginPath();
            tempCtx.arc(Math.random() * 200, Math.random() * 200, size, 0, Math.PI * 2);
            tempCtx.fill();
        }

        tempCtx.fillStyle = '#654321';
        tempCtx.font = 'bold 10px Microsoft YaHei';
        tempCtx.textAlign = 'center';
        tempCtx.fillText(`细度: ${processingFramework.results.fineness.toFixed(1)}μm`, 100, 170);
        tempCtx.fillText(`均匀度: ${processingFramework.results.uniformity.toFixed(1)}%`, 100, 185);

        const powderImage = tempCanvas.toDataURL('image/png');

        const snapshotData = {
            params_id: uiState.selectedParamsId,
            fineness: processingFramework.results.fineness,
            uniformity: processingFramework.results.uniformity,
            grinding_time: processingFramework.state.grindingTime,
            powder_image: powderImage,
            size_distribution: processingFramework.results.sizeDistribution,
            groove_depth: processingFramework.state.grooveDepth,
            grinding_force: processingFramework.results.grindingForce,
            work_done: processingFramework.results.workDone,
            shear_factor: processingFramework.results.shearFactor,
            slip_ratio: processingFramework.results.slipRatio,
            quality_metrics: processingFramework.getProcessingQualityMetrics(),
            herb_info: processingFramework.currentHerb ? {
                id: processingFramework.currentHerb.id,
                name: processingFramework.currentHerb.name,
                targetFineness: processingFramework.currentHerb.targetFineness
            } : null,
            fineness_history: processingFramework.getFinenessHistory(),
            processing_state: {
                wheel_weight: processingFramework.state.wheelWeight,
                push_pull_speed: processingFramework.state.pushPullSpeed,
                friction_coefficient: processingFramework.state.frictionCoefficient,
                total_distance: processingFramework.state.totalDistance
            }
        };

        const response = await fetch('/api/snapshots', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(snapshotData)
        });

        if (response.ok) {
            alert('快照保存成功！');
            loadSnapshots();
        } else {
            const data = await response.json();
            alert('保存失败: ' + data.error);
        }
    } catch (err) {
        console.error('保存快照失败:', err);
        alert('保存失败');
    }
}

async function loadSnapshots() {
    try {
        const response = await fetch('/api/snapshots');
        const snapshots = await response.json();
        renderSnapshotsList(snapshots);
    } catch (err) {
        console.error('加载快照失败:', err);
    }
}

function renderSnapshotsList(snapshots) {
    const list = document.getElementById('snapshotsList');
    if (snapshots.length === 0) {
        list.innerHTML = '<p style="color: #8b7355; text-align: center;">暂无保存的快照</p>';
        return;
    }

    list.innerHTML = snapshots.map(snapshot => {
        const dist = snapshot.size_distribution || {};
        const distHtml = Object.entries(dist).length > 0
            ? Object.entries(dist).map(([k, v]) => `${k}:${v.toFixed(1)}%`).join(' | ')
            : '无筛分数据';

        const quality = snapshot.quality_metrics || {};
        const herb = snapshot.herb_info || {};

        return `
        <div class="snapshot-item" data-id="${snapshot.id}">
            <div class="snapshot-header">
                ${snapshot.powder_image ? `<img src="${snapshot.powder_image}" class="snapshot-thumbnail" alt="药粉快照">` : ''}
                <div style="flex: 1;">
                    <div class="snapshot-name">${snapshot.params_name || '未命名'}${quality.grade ? ` <span style="color: ${quality.grade.color}">[${quality.grade.grade}]</span>` : ''}${herb.name ? ` · ${herb.name}` : ''}</div>
                    <div class="snapshot-details">
                        细度: ${snapshot.fineness.toFixed(1)}μm | 均匀度: ${snapshot.uniformity.toFixed(1)}%
                    </div>
                    <div class="snapshot-details">
                        研磨时间: ${snapshot.grinding_time.toFixed(1)}s | 沟槽: ${snapshot.groove_depth ? snapshot.groove_depth.toFixed(2) : 'N/A'}mm
                    </div>
                </div>
            </div>
            <div class="snapshot-actions">
                <button onclick="viewSnapshotDetail('${snapshot.id}')">详情</button>
                <button onclick="deleteSnapshot('${snapshot.id}')">删除</button>
            </div>
        </div>
    `}).join('');
}

window.viewSnapshotDetail = async function(id) {
    try {
        const response = await fetch(`/api/snapshots/${id}`);
        const snapshot = await response.json();
        if (response.ok) {
            showSnapshotDetail(snapshot);
        }
    } catch (err) {
        console.error('获取快照详情失败:', err);
        alert('获取详情失败');
    }
};

function showSnapshotDetail(snapshot) {
    const modal = document.getElementById('modal');
    const modalTitle = document.getElementById('modalTitle');
    const modalBody = document.getElementById('modalBody');

    const dist = snapshot.size_distribution || {};
    const quality = snapshot.quality_metrics || {};
    const state = snapshot.processing_state || {};
    const herb = snapshot.herb_info || {};

    const colors = ['#8b4513', '#a0522d', '#cd853f', '#daa520', '#ffd700'];

    modalTitle.textContent = '药粉快照详情';
    modalBody.innerHTML = `
        <div style="text-align: center; margin-bottom: 20px;">
            ${snapshot.powder_image ? `<img src="${snapshot.powder_image}" style="border-radius: 8px; max-width: 200px;">` : ''}
        </div>
        <div class="form-group">
            <label>基本信息</label>
            <div style="padding: 10px; background: rgba(0,0,0,0.3); border-radius: 8px;">
                <p>工艺参数: <strong>${snapshot.params_name || '未命名'}</strong></p>
                ${herb.name ? `<p>药材: <strong style="color: #ffd700;">${herb.name}</strong> (目标细度: ${herb.targetFineness}μm)</p>` : ''}
                <p>药粉细度: <strong>${snapshot.fineness.toFixed(1)} μm</strong></p>
                <p>均匀度: <strong>${snapshot.uniformity.toFixed(1)} %</strong></p>
                <p>研磨时间: <strong>${snapshot.grinding_time.toFixed(1)} s</strong></p>
                ${snapshot.groove_depth ? `<p>沟槽深度: <strong>${snapshot.groove_depth.toFixed(2)} mm</strong></p>` : ''}
                ${quality.grade ? `<p>品质等级: <strong style="color: ${quality.grade.color};">${quality.grade.grade}</strong> (${quality.overallScore}分)</p>` : ''}
            </div>
        </div>
        <div class="form-group">
            <label>物理参数</label>
            <div style="padding: 10px; background: rgba(0,0,0,0.3); border-radius: 8px;">
                ${snapshot.grinding_force ? `<p>研磨力: <strong>${snapshot.grinding_force.toFixed(2)} N</strong></p>` : ''}
                ${snapshot.work_done ? `<p>总功: <strong>${snapshot.work_done.toFixed(2)} J</strong></p>` : ''}
                ${snapshot.shear_factor ? `<p>剪切因子: <strong>${(snapshot.shear_factor * 100).toFixed(1)} %</strong></p>` : ''}
                ${snapshot.slip_ratio !== undefined ? `<p>打滑率: <strong>${(snapshot.slip_ratio * 100).toFixed(1)} %</strong></p>` : ''}
                ${state.total_distance ? `<p>总行程: <strong>${(state.total_distance / 100).toFixed(2)} m</strong></p>` : ''}
            </div>
        </div>
        <div class="form-group">
            <label>粒径分布（筛分数据）</label>
            <div style="padding: 10px; background: rgba(0,0,0,0.3); border-radius: 8px;">
                ${Object.entries(dist).length > 0
                    ? Object.entries(dist).map(([range, percent], index) => `
                        <div style="display: flex; align-items: center; margin: 5px 0;">
                            <span style="width: 80px;">${range}</span>
                            <div style="flex: 1; height: 12px; background: rgba(101, 67, 33, 0.5); border-radius: 6px; overflow: hidden; margin: 0 10px;">
                                <div style="height: 100%; width: ${percent}%; background: ${colors[index]}; border-radius: 6px;"></div>
                            </div>
                            <span style="width: 50px; text-align: right;">${percent.toFixed(1)}%</span>
                        </div>
                    `).join('')
                    : '<p style="color: #8b7355;">无筛分数据</p>'
                }
            </div>
        </div>
        <div class="modal-actions">
            <button class="btn btn-secondary" onclick="hideModal()">关闭</button>
        </div>
    `;

    modal.classList.remove('hidden');
}

window.deleteSnapshot = async function(id) {
    if (!confirm('确定要删除这个快照吗？')) return;
    try {
        const response = await fetch(`/api/snapshots/${id}`, { method: 'DELETE' });
        if (response.ok) {
            loadSnapshots();
            alert('删除成功！');
        }
    } catch (err) {
        console.error('删除快照失败:', err);
        alert('删除失败');
    }
};

function showSaveParamsModal() {
    const modal = document.getElementById('modal');
    const modalTitle = document.getElementById('modalTitle');
    const modalBody = document.getElementById('modalBody');

    modalTitle.textContent = '保存工艺参数';
    modalBody.innerHTML = `
        <div class="form-group">
            <label for="paramName">参数名称</label>
            <input type="text" id="paramName" placeholder="例如：当归炮制工艺" value="工艺参数 ${new Date().toLocaleString()}">
        </div>
        <div class="form-group">
            <label>当前参数</label>
            <div style="padding: 10px; background: rgba(0,0,0,0.3); border-radius: 8px;">
                <p>碾轮重量: <strong>${processingFramework.state.wheelWeight}</strong> kg</p>
                <p>推拉速度: <strong>${processingFramework.state.pushPullSpeed}</strong> m/s</p>
                <p>摩擦系数: <strong>${processingFramework.state.frictionCoefficient.toFixed(2)}</strong></p>
                <p>沟槽深度: <strong>${processingFramework.state.grooveDepth.toFixed(2)}</strong> mm</p>
                <p>初始沟槽深度: <strong>${processingFramework.config.initialGrooveDepth}</strong> mm</p>
                ${processingFramework.currentHerb ? `<p>药材: <strong>${processingFramework.currentHerb.name}</strong></p>` : ''}
            </div>
        </div>
        <div class="modal-actions">
            <button class="btn btn-primary" onclick="confirmSaveParams()">保存</button>
            <button class="btn btn-secondary" onclick="hideModal()">取消</button>
        </div>
    `;

    modal.classList.remove('hidden');
}

window.confirmSaveParams = function() {
    const name = document.getElementById('paramName').value.trim();
    if (!name) {
        alert('请输入参数名称');
        return;
    }
    saveParams(name);
};

function hideModal() {
    document.getElementById('modal').classList.add('hidden');
}

function init() {
    initHerbs();
    initControls();
    loadParams();
    loadSnapshots();
    updateUI();

    uiState.lastTime = performance.now();
    animate(uiState.lastTime);

    document.getElementById('pauseBtn').disabled = true;
    document.getElementById('grooveValue').textContent = processingFramework.state.grooveDepth.toFixed(2);
}

init();
