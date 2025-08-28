
const CHARS = "$@B%8&WM#*oahkbdpqwmZO0QLCJUYXzcvunxrjft/\|()1{}[]?-_+~<>i!lI;:,<>~\"^`'. ";

const video = document.getElementById('video');
const canvas = document.getElementById('hiddenCanvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });
const view = document.getElementById('view');
const statusEl = document.getElementById('status');

const colsSlider = document.getElementById('cols');
const colsVal = document.getElementById('colsVal');
const fontsizeSlider = document.getElementById('fontsize');
const fontsizeVal = document.getElementById('fontsizeVal');
const fpsSlider = document.getElementById('fps');
const fpsVal = document.getElementById('fpsVal');
const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const captureBtn = document.getElementById('captureBtn');

let running = false;
let lastFrameTime = 0;
let lastHtmlLines = [];
let lastFontSize = 10;

colsSlider.addEventListener('input', ()=> colsVal.textContent = colsSlider.value);
fontsizeSlider.addEventListener('input', ()=> fontsizeVal.textContent = fontsizeSlider.value);
fpsSlider.addEventListener('input', ()=> fpsVal.textContent = fpsSlider.value);

async function start() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    video.srcObject = stream;
    running = true;
    startBtn.disabled = true;
    stopBtn.disabled = false;
    captureBtn.disabled = false;
    statusEl.textContent = 'Status: camera started';
    requestAnimationFrame(loop);
  } catch (e) {
    statusEl.textContent = 'Camera error: ' + e.message;
  }
}

function stop() {
  running = false;
  const stream = video.srcObject;
  if (stream) {
    for (const t of stream.getTracks()) t.stop();
  }
  video.srcObject = null;
  startBtn.disabled = false;
  stopBtn.disabled = true;
  captureBtn.disabled = true;
  statusEl.textContent = 'Status: stopped';
}

startBtn.addEventListener('click', start);
stopBtn.addEventListener('click', stop);

function loop(ts) {
  if (!running) return;
  const fpsCap = parseInt(fpsSlider.value, 10) || 15;
  if (ts - lastFrameTime < 1000 / fpsCap) {
    requestAnimationFrame(loop);
    return;
  }
  lastFrameTime = ts;

  if (video.videoWidth && video.videoHeight) {
    const columns = parseInt(colsSlider.value, 10) || 120;
    const aspect = 2.0;
    const h = video.videoHeight;
    const w = video.videoWidth;
    const newW = columns;
    const newH = Math.max(1, Math.floor((h / w) * columns / aspect));

    canvas.width = newW;
    canvas.height = newH;

    ctx.save();
    ctx.scale(-1, 1);
    ctx.drawImage(video, -newW, 0, newW, newH);
    ctx.restore();

    const img = ctx.getImageData(0, 0, newW, newH);
    const data = img.data;

    let htmlLines = [];
    for (let y = 0; y < newH; y++) {
      let row = '';
      for (let x = 0; x < newW; x++) {
        const i = (y * newW + x) * 4;
        const r = data[i], g = data[i+1], b = data[i+2];
        const gray = 0.299 * r + 0.587 * g + 0.114 * b;
        const idx = Math.min(CHARS.length - 1, Math.max(0, Math.floor((gray / 255) * (CHARS.length - 1))));
        const ch = CHARS[idx];
        row += `<span style="color:rgb(${r},${g},${b})">${ch}</span>`;
      }
      htmlLines.push(row);
    }
    lastHtmlLines = htmlLines;
    lastFontSize = parseInt(fontsizeSlider.value, 10);
    view.innerHTML = `<pre style="font-size:${fontsizeSlider.value}px;">${htmlLines.join('\n')}</pre>`;
  }
  requestAnimationFrame(loop);
}

// --- Capture ASCII Art as JPG Image ---
function captureAsciiArt() {
  if (!lastHtmlLines.length) return;

  // Create a temporary canvas to render the ASCII art with color
  const fontSize = lastFontSize;
  const lineHeight = fontSize * 1.2;
  const lines = lastHtmlLines;
  
  const textLength = lines[0] ? lines[0].replace(/<[^>]+>/g, '').length : 0;
  const width = Math.ceil(textLength * fontSize * 0.6);
  const height = Math.ceil(lines.length * lineHeight);

  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = width;
  tempCanvas.height = height;
  const tempCtx = tempCanvas.getContext('2d');

  tempCtx.fillStyle = "#000";
  tempCtx.fillRect(0, 0, width, height);
  tempCtx.font = `${fontSize}px monospace`;
  tempCtx.textBaseline = "top";

 
  lines.forEach((line, y) => {
    let x = 0;
    const regex = /<span style="color:rgb\((\d+),(\d+),(\d+)\)">(.)<\/span>/g;
    let match;
    while ((match = regex.exec(line)) !== null) {
      const [_, r, g, b, ch] = match;
      tempCtx.fillStyle = `rgb(${r},${g},${b})`;
      tempCtx.fillText(ch, x * fontSize * 0.6, y * lineHeight);
      x++;
    }
  });

  
  tempCanvas.toBlob(function(blob) {
    const link = document.createElement('a');
    link.download = 'character-image.jpg';
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }, 'image/jpeg', 0.92);
}

captureBtn.addEventListener('click', captureAsciiArt);