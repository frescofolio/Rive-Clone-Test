const canvas = document.getElementById('canvasAnimacion'), ctx = canvas.getContext('2d');
const btnPlay = document.getElementById('btnPlay'), btnPause = document.getElementById('btnPause'), btnReset = document.getElementById('btnReset');
let stars = [], audioCtx, analyser, dataArray, audio, audioIniciado = false;
const COLS = 38, FILAS = 12;

let bandas = { grave: { c: 0, s: 0, m: 1 }, medio: { c: 0, s: 0, m: 1 }, percu: { c: 0, s: 0, m: 1 } };
let modoActual = "MELODIA", contadorModo = 0, energiaImpacto = 0, uPercu = 0, tOlas = 0;
const mouse = { x: null, y: null, radius: 120, f: 0 };

const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
window.addEventListener('resize', resize); resize();

window.addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.f = Math.min(40, mouse.f + 2); });
window.addEventListener('mousedown', () => mouse.f = 100);
window.addEventListener('mouseleave', () => mouse.x = mouse.y = null);

function initAudio() {
    if (audioIniciado) return;
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    analyser = audioCtx.createAnalyser();
    audio = new Audio('cancion.mp3'); audio.crossOrigin = "anonymous";
    audioCtx.createMediaElementSource(audio).connect(analyser); analyser.connect(audioCtx.destination);
    analyser.fftSize = 512; dataArray = new Uint8Array(analyser.frequencyBinCount);
    audioIniciado = true;
}

const toggleUI = (play) => { btnPlay.style.display = play ? 'none' : 'inline-block'; btnPause.style.display = play ? 'inline-block' : 'none'; };

btnPlay.addEventListener('click', () => { initAudio(); if(audioCtx.state==='suspended') audioCtx.resume(); audio.play().then(() => toggleUI(true)); });
btnPause.addEventListener('click', () => { if(audioIniciado) { audio.pause(); toggleUI(false); } });
btnReset.addEventListener('click', () => { if(audioIniciado) { audio.currentTime = 0; Object.keys(bandas).forEach(b => bandas[b].m = 1); if(audio.paused) audio.play().then(() => toggleUI(true)); } });

class OceanBubble {
    constructor(gX, gY) { 
        this.gX = gX; 
        this.gY = gY; 
        this.bHue = Math.random() * 20 + 190; 
        this.defM = 0; 
    }
    
    update() {
        this.x = (window.innerWidth / (COLS - 1)) * this.gX;
        this.baseY = window.innerHeight * 0.65 + (this.gY * ((window.innerHeight * 0.3) / FILAS));
        
        // Ajustamos la frecuencia a 0.004 para suavizar la cantidad de crestas de la ola
        let yM = this.baseY + (Math.sin(this.x * 0.004 + tOlas) * Math.cos(this.x * 0.007 - tOlas) * 20);
        
        if (modoActual === "BAJOS") yM -= bandas.grave.s * 0.9 * (1 - this.gY / FILAS);
        else if (modoActual === "MELODIA") yM += bandas.medio.s * 1.2 * Math.sin(this.gX * 0.12 + tOlas);
        else if (modoActual === "PERCUSION") yM += Math.sin(this.x * 0.03) * (energiaImpacto * 2.5) * Math.sin(this.gX * 0.5) - (bandas.percu.s * 0.3);

        if (mouse.x !== null && mouse.y !== null) {
            let d = Math.hypot(mouse.x - this.x, mouse.y - this.baseY);
            this.defM += (d < mouse.radius) ? (Math.sin(d * 0.05 - tOlas * 4) * mouse.f * 0.4 * ((mouse.radius - d) / mouse.radius) - this.defM) * 0.2 : -this.defM * 0.15;
        } else { this.defM *= 0.85; }
        this.y = yM + this.defM;
    }
    
    draw() {
        let pC = (this.gY + 1) / FILAS, modT = (modoActual === "PERCUSION") ? (energiaImpacto * 0.15) : (bandas.medio.s * 0.06);
        let radius = Math.max(1, pC * 3.5 + modT + (Math.abs(this.defM) * 0.03)); 
        let tone = this.bHue, lum = 55;
        
        if (modoActual === "BAJOS") tone += bandas.grave.s * 0.2;
        else if (modoActual === "MELODIA") { tone += 40 + bandas.medio.s * 0.4; lum += 15; }
        else if (modoActual === "PERCUSION") { tone += 80 + energiaImpacto * 1.5; lum += 30; }
        
        ctx.beginPath();
        ctx.arc(this.x, this.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${tone}, 100%, ${Math.min(95, lum)}%, ${0.35 + pC * 0.65})`;
        ctx.fill();
    }
}

function animate() {
    ctx.fillStyle = `rgba(2, 8, 19, ${modoActual === "PERCUSION" ? 0.15 : 0.24})`; 
    ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
    
    if (audioIniciado && audio && !audio.paused) {
        analyser.getByteFrequencyData(dataArray);
        let sG = 0, sM = 0, sP = 0;
        for (let i = 1; i <= 110; i++) { if(i<=6) sG += dataArray[i]; else if(i<=35) sM += dataArray[i]; else sP += dataArray[i]; }
        bandas.grave.c = sG/6; bandas.medio.c = sM/29; bandas.percu.c = sP/75;

        Object.keys(bandas).forEach(b => {
            bandas[b].m = (bandas[b].c > bandas[b].m) ? bandas[b].c : Math.max(1, bandas[b].m * 0.996);
            bandas[b].s += (bandas[b].c - bandas[b].s) * (b === 'percu' ? 0.22 : 0.12);
        });

        let cI = bandas.percu.c - uPercu; energiaImpacto = (cI > 0) ? energiaImpacto + (cI * 4.0 - energiaImpacto) * 0.45 : energiaImpacto * 0.85; uPercu = bandas.percu.c;
        if (++contadorModo > 45) {
            let rG = bandas.grave.s / bandas.grave.m, rM = bandas.medio.s / bandas.medio.m, rP = bandas.percu.s / bandas.percu.m;
            modoActual = (energiaImpacto > 25 && rP > rG && rP > rM) ? "PERCUSION" : (rG > rM * 1.1 && rG > rP) ? "BAJOS" : (rM > rG && rM > rP) ? "MELODIA" : modoActual;
            contadorModo = 0;
        }
        
        // --- OPTIMIZACIÓN DE RITMO: Movimiento ralentizado a la mitad ---
        let velocidadBase = (modoActual === "PERCUSION") ? 0.018 : 0.006; 
        tOlas += velocidadBase + (bandas.grave.s / bandas.grave.m) * 0.015;
    } else { 
        Object.keys(bandas).forEach(b => bandas[b].s *= 0.92); 
        energiaImpacto *= 0.8; 
        tOlas += 0.002; // Movimiento pasivo en pausa ultra lento
    }
    mouse.f *= 0.92;
    
    for (let i = 0; i < stars.length; i++) {
        stars[i].update();
        if (i % COLS !== COLS - 1) {
            let pC = (stars[i].gY + 1) / FILAS, bL = 0.15 + energiaImpacto * 0.005 + bandas.medio.s * 0.004;
            ctx.beginPath(); ctx.moveTo(stars[i].x, stars[i].y); ctx.lineTo(stars[i+1].x, stars[i+1].y);
            ctx.strokeStyle = `rgba(0, 240, 255, ${pC * Math.min(0.9, bL)})`; ctx.lineWidth = pC * (1.2 + energiaImpacto * 0.04); ctx.stroke();
        }
        stars[i].draw();
    }
    requestAnimationFrame(animate);
}

for (let f = 0; f < FILAS; f++) for (let c = 0; c < COLS; c++) stars.push(new OceanBubble(c, f));
animate();
