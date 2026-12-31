const COLORS = [
    '#6366f1', '#ec4899', '#14b8a6', '#f59e0b',
    '#8b5cf6', '#ef4444', '#06b6d4', '#10b981',
    '#3b82f6', '#f97316', '#a855f7', '#22c55e',
];

export class RouletteWheel {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.slices = [];
        this.rotation = 0;
        this.isSpinning = false;
    }

    setSlices(slices) {
        this.slices = slices;
        this.draw();
    }

    draw() {
        const { ctx, canvas, slices } = this;
        const cx = canvas.width / 2;
        const cy = canvas.height / 2;
        const radius = Math.min(cx, cy) - 10;

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        if (slices.length === 0) {
            ctx.beginPath();
            ctx.arc(cx, cy, radius, 0, Math.PI * 2);
            ctx.fillStyle = '#1e293b';
            ctx.fill();
            ctx.fillStyle = '#94a3b8';
            ctx.font = '600 16px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('Sin opciones disponibles', cx, cy);
            return;
        }

        const sliceAngle = (Math.PI * 2) / slices.length;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(this.rotation);

        slices.forEach((slice, i) => {
            const start = i * sliceAngle;
            const end = start + sliceAngle;

            // Dibujamos cada gajo
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.arc(0, 0, radius, start, end);
            ctx.closePath();
            ctx.fillStyle = COLORS[i % COLORS.length];
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = '#0f172a';
            ctx.stroke();

            // Texto dentro del gajo
            ctx.save();
            ctx.rotate(start + sliceAngle / 2);
            ctx.textAlign = 'right';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#ffffff';
            ctx.font = '700 12px system-ui, sans-serif';
            const label = slice.label.length > 15 ? slice.label.slice(0, 14) + '…' : slice.label;
            ctx.fillText(label, radius - 14, 0);
            ctx.restore();
        });

        ctx.restore();

        // Borde exterior metálico con puntos luminosos estilo arcade
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.lineWidth = 8;
        ctx.strokeStyle = '#1e293b';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(cx, cy, radius + 3, 0, Math.PI * 2);
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
        ctx.stroke();

        // Luces alrededor del aro
        const lights = 24;
        for (let i = 0; i < lights; i++) {
            const angle = (i * Math.PI * 2) / lights;
            const lx = cx + Math.cos(angle) * radius;
            const ly = cy + Math.sin(angle) * radius;
            ctx.beginPath();
            ctx.arc(lx, ly, 2.6, 0, Math.PI * 2);
            ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#38bdf8';
            ctx.fill();
        }

        // Centro estilo Pokéball dorada brillante
        ctx.beginPath();
        ctx.arc(cx, cy, 26, 0, Math.PI * 2);
        ctx.fillStyle = '#090d1a';
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#facc15';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(cx, cy, 10, 0, Math.PI * 2);
        ctx.fillStyle = '#facc15';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#fef08a';
        ctx.stroke();
    }

    // Gira la ruleta y se detiene exactamente en el gajo ganador bajo el puntero superior
    spinToIndex(winnerIndex, durationMs = 3000) {
        if (this.isSpinning || this.slices.length === 0) return Promise.resolve(null);
        this.isSpinning = true;

        const sliceAngle = (Math.PI * 2) / this.slices.length;
        const pointerAngle = -Math.PI / 2; // Puntero arriba (12 en punto)
        const winnerCenter = winnerIndex * sliceAngle + sliceAngle / 2;
        const extraTurns = 6 * Math.PI * 2; // 6 vueltas completas

        const currentNorm = ((this.rotation % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        let target = pointerAngle - winnerCenter;
        target = ((target % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);

        const delta = ((target - currentNorm + Math.PI * 2) % (Math.PI * 2)) + extraTurns;
        const startRot = this.rotation;
        const startTime = performance.now();

        return new Promise((resolve) => {
            const animate = (now) => {
                const progress = Math.min((now - startTime) / durationMs, 1);
                const eased = 1 - Math.pow(1 - progress, 3); // Ease-out cúbico
                this.rotation = startRot + delta * eased;
                this.draw();

                if (progress < 1) {
                    requestAnimationFrame(animate);
                } else {
                    this.isSpinning = false;
                    resolve(this.slices[winnerIndex].data);
                }
            };
            requestAnimationFrame(animate);
        });
    }
}

// Elige un ganador justo de todo el pool y arma hasta maxSlices gajos visibles
export function buildWheelSample(pool, maxSlices = 16, getLabel = (x) => x.name) {
    if (pool.length === 0) return { slices: [], winnerIndex: -1 };

    const winner = pool[Math.floor(Math.random() * pool.length)];

    if (pool.length <= maxSlices) {
        return {
            slices: pool.map((item) => ({ label: getLabel(item), data: item })),
            winnerIndex: pool.indexOf(winner),
        };
    }

    const sample = [winner];
    const used = new Set([winner]);
    while (sample.length < maxSlices) {
        const candidate = pool[Math.floor(Math.random() * pool.length)];
        if (!used.has(candidate)) {
            used.add(candidate);
            sample.push(candidate);
        }
    }

    // Mezclamos para que el ganador no quede siempre primero
    sample.sort(() => Math.random() - 0.5);

    return {
        slices: sample.map((item) => ({ label: getLabel(item), data: item })),
        winnerIndex: sample.indexOf(winner),
    };
}