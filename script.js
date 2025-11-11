// Bubble Popper — mobile friendly
// touch/click to pop bubbles. Bubbles spawn and float up.
// When bubble reaches top: lose 1 life. Pop gives points. Game over at 0 lives.

(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d', { alpha: true });

  const overlay = document.getElementById('overlay');
  const playBtn = document.getElementById('playBtn');
  const exitBtn = document.getElementById('exitBtn');
  const fullscreenBtn = document.getElementById('fullscreenBtn');
  const restartBtn = document.getElementById('restartBtn');
  const muteBtn = document.getElementById('muteBtn');
  const scoreEl = document.getElementById('score');
  const livesEl = document.getElementById('lives');

  // Game state
  let width = 800, height = 600;
  let bubbles = [];
  let score = 0;
  let lives = 3;
  let running = false;
  let spawnRate = 700; // ms
  let lastSpawn = 0;
  let lastTime = 0;
  let speedMultiplier = 1;
  let muted = false;

  // Sounds (optional) - simple beep using WebAudio fallback if supported
  let audioCtx = null;
  try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch(e){ audioCtx = null; }

  function playPopSound() {
    if(muted || !audioCtx) return;
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = 'sine';
    o.frequency.value = 600 + Math.random()*300;
    g.gain.setValueAtTime(0.0001, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.25, audioCtx.currentTime + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.25);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + 0.3);
  }

  function resizeCanvasToDisplaySize() {
    // Fill the game-area; keep device pixel ratio for sharpness
    const ratio = window.devicePixelRatio || 1;
    const rect = canvas.parentElement.getBoundingClientRect();
    width = Math.max(320, Math.floor(rect.width));
    height = Math.max(320, Math.floor(rect.height));
    canvas.width = Math.floor(width * ratio);
    canvas.height = Math.floor(height * ratio);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  // Bubble constructor
  function createBubble() {
    const r = 18 + Math.random()*28; // radius
    const x = r + Math.random()*(width - 2*r);
    const y = height + r + Math.random()*60; // spawn below bottom
    const speed = 0.4 + Math.random()*1.2; // upward speed px/ms
    const hue = Math.floor(Math.random()*360);
    const points = Math.round(1 + (40 - r)/10); // smaller = more points
    return { x, y, r, speed, hue, points, born: performance.now(), popped:false };
  }

  function spawnBubble(now) {
    if(now - lastSpawn > spawnRate) {
      bubbles.push(createBubble());
      lastSpawn = now;
      // gradually increase difficulty
      if(spawnRate > 300) spawnRate -= 3 * speedMultiplier;
      speedMultiplier += 0.002;
    }
  }

  function drawBubble(b) {
    ctx.save();
    const grd = ctx.createRadialGradient(b.x - b.r*0.35, b.y - b.r*0.35, b.r*0.2, b.x, b.y, b.r);
    grd.addColorStop(0, `hsla(${b.hue},85%,75%,0.9)`);
    grd.addColorStop(0.6, `hsla(${b.hue},85%,60%,0.6)`);
    grd.addColorStop(1, `rgba(255,255,255,0.12)`);
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI*2);
    ctx.fill();

    // subtle shine
    ctx.beginPath();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.ellipse(b.x - b.r*0.35, b.y - b.r*0.5, b.r*0.45, b.r*0.28, -0.4, 0, Math.PI*2);
    ctx.fill();

    ctx.restore();
  }

  function updateBubbles(dt) {
    for(let i=bubbles.length-1;i>=0;i--) {
      const b = bubbles[i];
      b.y -= b.speed * dt * (1 + speedMultiplier*0.5);
      // if reached top -> miss
      if(b.y + b.r < 0) {
        bubbles.splice(i,1);
        loseLife();
      }
    }
  }

  function loseLife() {
    lives--;
    livesEl.textContent = `Lives: ${lives}`;
    if(lives <= 0) {
      endGame();
    }
  }

  function popAt(pos) {
    // pos = {x,y}
    for(let i=bubbles.length-1;i>=0;i--) {
      const b = bubbles[i];
      const dx = pos.x - b.x;
      const dy = pos.y - b.y;
      if(dx*dx + dy*dy <= b.r*b.r) {
        // popped
        score += b.points;
        scoreEl.textContent = `Score: ${score}`;
        bubbles.splice(i,1);
        popEffect(pos.x,pos.y,b.hue);
        playPopSound();
        return true;
      }
    }
    return false;
  }

  function popEffect(x,y,hue) {
    // simple expanding ring
    const start = performance.now();
    const duration = 420;
    const maxR = 60;
    function ring(now) {
      const t = (now - start)/duration;
      if(t>1) return;
      ctx.save();
      ctx.beginPath();
      ctx.lineWidth = 3*(1-t);
      ctx.strokeStyle = `rgba(255,255,255,${0.9*(1-t)})`;
      ctx.arc(x,y, maxR * t,0,Math.PI*2);
      ctx.stroke();
      ctx.restore();
      requestAnimationFrame(ring);
    }
    requestAnimationFrame(ring);
  }

  // Input handling (mobile & mouse)
  function getPointerPos(evt) {
    const rect = canvas.getBoundingClientRect();
    let clientX, clientY;
    if(evt.touches && evt.touches[0]) {
      clientX = evt.touches[0].clientX;
      clientY = evt.touches[0].clientY;
    } else {
      clientX = evt.clientX;
      clientY = evt.clientY;
    }
    return { x: (clientX - rect.left) * (canvas.width / parseFloat(canvas.style.width)) / (window.devicePixelRatio||1),
             y: (clientY - rect.top) * (canvas.height / parseFloat(canvas.style.height)) / (window.devicePixelRatio||1) };
  }

  function pointerDownHandler(e) {
    e.preventDefault();
    const p = getPointerPos(e);
    // convert to CSS pixel coords used by draw (ctx transformed)
    // We set ctx transform to pixel ratio, so we can map to displayed width directly:
    const rect = canvas.getBoundingClientRect();
    const x = p.x * (parseFloat(canvas.style.width) / canvas.width);
    const y = p.y * (parseFloat(canvas.style.height) / canvas.height);
    // simpler: compute relative to CSS dims
    const cssX = (e.touches && e.touches[0]) ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const cssY = (e.touches && e.touches[0]) ? e.touches[0].clientY - rect.top : e.clientY - rect.top;
    // scale css coords to logical coordinates used in drawing
    const scaleX = canvas.width / parseFloat(canvas.style.width);
    const scaleY = canvas.height / parseFloat(canvas.style.height);
    const logicalX = cssX * scaleX / (window.devicePixelRatio||1);
    const logicalY = cssY * scaleY / (window.devicePixelRatio||1);

    popAt({ x: logicalX, y: logicalY });
  }

  // Game loop
  function loop(now) {
    if(!running) return;
    if(!lastTime) lastTime = now;
    const dt = now - lastTime;
    lastTime = now;

    // spawn
    spawnBubble(now);

    // update
    updateBubbles(dt);

    // clear
    ctx.clearRect(0,0,canvas.width,canvas.height);

    // draw bubbles
    for(const b of bubbles) drawBubble(b);

    requestAnimationFrame(loop);
  }

  // Start / End
  function startGame() {
    score = 0; lives = 3;
    scoreEl.textContent = `Score: ${score}`;
    livesEl.textContent = `Lives: ${lives}`;
    bubbles = [];
    spawnRate = 700;
    speedMultiplier = 1;
    running = true;
    overlay.style.display = 'none';
    lastSpawn = performance.now();
    lastTime = 0;
    requestAnimationFrame(loop);
  }

  function endGame() {
    running = false;
    overlay.style.display = 'flex';
    overlay.querySelector('.hint').textContent = `Game Over • Score: ${score} • Tap Play to try again`;
    overlay.querySelector('#playBtn').textContent = 'Play Again';
    // keep exitBtn visible; optionally show play directly
  }

  // Fullscreen & controls
  function enterFullscreen() {
    const el = document.documentElement;
    if (el.requestFullscreen) return el.requestFullscreen();
    if (el.webkitRequestFullscreen) return el.webkitRequestFullscreen();
    if (el.mozRequestFullScreen) return el.mozRequestFullScreen();
    if (el.msRequestFullscreen) return el.msRequestFullscreen();
  }
  function exitFullscreen() {
    if (document.exitFullscreen) return document.exitFullscreen();
    if (document.webkitExitFullscreen) return document.webkitExitFullscreen();
    if (document.mozCancelFullScreen) return document.mozCancelFullScreen();
    if (document.msExitFullscreen) return document.msExitFullscreen();
  }

  // Hook up UI
  playBtn.addEventListener('click', async () => {
    // prompt audio context resume on user gesture
    if(audioCtx && audioCtx.state === 'suspended') await audioCtx.resume();
    // enter fullscreen when starting (works in user gesture)
    await enterFullscreen().catch(()=>{ /* ignore if blocked */ });
    startGame();
  });

  restartBtn.addEventListener('click', () => {
    startGame();
  });

  fullscreenBtn.addEventListener('click', async () => {
    await enterFullscreen().catch(()=>{});
  });

  exitBtn.addEventListener('click', async () => {
    await exitFullscreen().catch(()=>{});
  });

  muteBtn.addEventListener('click', () => {
    muted = !muted;
    muteBtn.textContent = muted ? '🔈' : '🔊';
  });

  // Input listeners
  canvas.addEventListener('touchstart', pointerDownHandler, { passive: false });
  canvas.addEventListener('mousedown', pointerDownHandler);

  // prevent page scroll during touch drag
  window.addEventListener('touchmove', (e)=>{ if(running) e.preventDefault(); }, { passive:false });

  // handle resize
  function onResize() {
    resizeCanvasToDisplaySize();
  }
  window.addEventListener('resize', onResize);
  // initial sizing
  onResize();

  // ensure overlay Play is visible initially
  overlay.style.display = 'flex';
  overlay.querySelector('.hint').textContent = 'Tap bubbles to pop them. Pop fast — don\'t let them reach the top!';
})();
