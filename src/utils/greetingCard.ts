/**
 * P2 Feature: Export a PNG greeting card with the Jogja night scene,
 * fireworks, user's name, and 2027 wish. Pure Canvas 2D, no external libs.
 */
export async function downloadGreetingCardPng(options: {
  nama: string;
  harapan: string;
}): Promise<void> {
  const { nama, harapan } = options;
  const W = 1200;
  const H = 1500;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  try {
    await Promise.allSettled([
      document.fonts.load('400 72px "Shrikhand"'),
      document.fonts.load('900 130px "Fraunces"'),
      document.fonts.load('600 28px "Nunito"'),
    ]);
  } catch {
    // Fallback cleanly if needed
  }

  // Pitch-black long-exposure night sky
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#030305');
  sky.addColorStop(0.62, '#07060B');
  sky.addColorStop(0.84, '#14101A');
  sky.addColorStop(1, '#261816');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // 60 subtle stars
  for (let i = 0; i < 60; i++) {
    const sx = (i * 197 + 43) % W;
    const sy = (i * 131 + 29) % (H * 0.62);
    const r = 0.9 + (i % 3) * 0.55;
    ctx.fillStyle = `rgba(255, 244, 214, ${0.18 + (i % 5) * 0.08})`;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Decorative firework bursts
  const bursts = [
    { x: 240, y: 290, r: 150, colors: ['#FFF6D6', '#F6B21A', '#E87A0C'] },
    { x: 960, y: 260, r: 170, colors: ['#E5FDFF', '#8FE3F0', '#F29AD0'] },
    { x: 600, y: 190, r: 130, colors: ['#FFFFFF', '#F6B21A', '#FFE38A'] },
  ];
  for (const b of bursts) {
    const count = 64;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const dist = b.r * (0.45 + ((i * 37) % 100) / 170);
      const px = b.x + Math.cos(ang) * dist;
      const py = b.y + Math.sin(ang) * dist;
      ctx.strokeStyle = b.colors[i % b.colors.length];
      ctx.globalAlpha = 0.78;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(b.x + Math.cos(ang) * dist * 0.65, b.y + Math.sin(ang) * dist * 0.65);
      ctx.lineTo(px, py);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  const G = 1230;
  // Warm horizon glow behind Tugu
  const ambGlow = ctx.createRadialGradient(W / 2, G - 100, 20, W / 2, G - 80, 520);
  ambGlow.addColorStop(0, 'rgba(255, 212, 138, 0.25)');
  ambGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = ambGlow;
  ctx.fillRect(0, G - 600, W, 650);

  // Left colonial shophouses + weathered white wall
  ctx.fillStyle = '#B9B2A6';
  ctx.fillRect(0, G - 165, 260, 165);
  ctx.fillRect(260, G - 180, 195, 180);
  ctx.fillStyle = '#3A3638';
  ctx.fillRect(0, G - 66, 455, 66);
  ctx.fillStyle = '#FFD27A';
  [36, 98, 160, 216].forEach((wx) => {
    ctx.beginPath();
    ctx.roundRect(wx, G - 138, 28, 44, [14, 14, 2, 2]);
    ctx.fill();
  });

  // Right low shophouses + plain glowing light box
  ctx.fillStyle = '#3A3638';
  ctx.fillRect(760, G - 135, 210, 135);
  ctx.fillStyle = '#7D766D';
  ctx.fillRect(970, G - 155, 230, 155);
  ctx.fillStyle = 'rgba(255, 224, 152, 0.72)';
  ctx.fillRect(792, G - 86, 86, 20);

  // Authentic Tugu Pal Putih
  const tx = W / 2;
  ctx.fillStyle = '#F4EFE4';
  ctx.fillRect(tx - 105, G - 32, 210, 32);
  ctx.fillRect(tx - 95, G - 62, 190, 30);
  ctx.fillRect(tx - 85, G - 90, 170, 28);
  ctx.fillRect(tx - 65, G - 220, 130, 130);
  ctx.fillStyle = '#D9A62E';
  ctx.fillRect(tx - 31, G - 198, 62, 86);
  ctx.fillStyle = '#D9CDB8';
  ctx.fillRect(tx - 27, G - 194, 54, 78);
  ctx.fillStyle = '#F4EFE4';
  ctx.fillRect(tx - 80, G - 246, 160, 16);
  ctx.fillStyle = '#D9A62E';
  ctx.fillRect(tx - 72, G - 230, 144, 10);
  ctx.fillStyle = '#F4EFE4';
  ctx.beginPath();
  ctx.moveTo(tx - 45, G - 260);
  ctx.lineTo(tx - 22, G - 430);
  ctx.lineTo(tx + 22, G - 430);
  ctx.lineTo(tx + 45, G - 260);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#BFB4A4';
  ctx.beginPath();
  ctx.moveTo(tx + 8, G - 260);
  ctx.lineTo(tx + 4, G - 430);
  ctx.lineTo(tx + 22, G - 430);
  ctx.lineTo(tx + 45, G - 260);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#D9A62E';
  ctx.fillRect(tx - 28, G - 438, 56, 8);
  ctx.fillStyle = '#F4EFE4';
  ctx.beginPath();
  ctx.moveTo(tx - 24, G - 452);
  ctx.lineTo(tx, G - 472);
  ctx.lineTo(tx + 24, G - 452);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#D9A62E';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(tx, G - 472);
  ctx.lineTo(tx, G - 522);
  ctx.stroke();

  // Orange crowd barrier
  ctx.strokeStyle = 'rgba(240, 120, 42, 0.85)';
  ctx.lineWidth = 2.5;
  [G - 74, G - 38, G].forEach((ry) => {
    ctx.beginPath();
    ctx.moveTo(tx - 250, ry);
    ctx.lineTo(tx + 250, ry);
    ctx.stroke();
  });
  for (let px = tx - 250; px <= tx + 250; px += 24) {
    ctx.beginPath();
    ctx.moveTo(px, G - 74);
    ctx.lineTo(px, G);
    ctx.stroke();
  }

  // Dark asphalt road + glowing red/yellow/white light trails
  ctx.fillStyle = '#17120F';
  ctx.fillRect(0, G, W, H - G);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const trails = [
    { y: G + 18, c: '#FF3B24', lw: 5 },
    { y: G + 32, c: '#FFB020', lw: 7 },
    { y: G + 48, c: '#FFF4D6', lw: 4 },
    { y: G + 64, c: '#FF3B24', lw: 4 },
  ];
  trails.forEach((tr) => {
    const tg = ctx.createLinearGradient(0, tr.y, W, tr.y);
    tg.addColorStop(0, 'rgba(0,0,0,0)');
    tg.addColorStop(0.5, tr.c);
    tg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.strokeStyle = tg;
    ctx.lineWidth = tr.lw;
    ctx.beginPath();
    ctx.moveTo(0, tr.y);
    ctx.lineTo(W, tr.y);
    ctx.stroke();
  });
  ctx.restore();

  // Foreground speckled stone sphere (`bola batu`)
  const bx = W * 0.44;
  const by = H + 15;
  const br = 180;
  ctx.save();
  ctx.beginPath();
  ctx.arc(bx, by, br, 0, Math.PI * 2);
  ctx.clip();
  const bg = ctx.createRadialGradient(bx, by - br * 0.72, 16, bx, by, br);
  bg.addColorStop(0, '#B5B0A1');
  bg.addColorStop(0.4, '#7A766A');
  bg.addColorStop(1, '#221E1B');
  ctx.fillStyle = bg;
  ctx.fillRect(bx - br, by - br, br * 2, br * 2);
  ctx.restore();

  // Year 2027
  const goldGrad = ctx.createLinearGradient(0, 390, 0, 560);
  goldGrad.addColorStop(0, '#FBF0CC');
  goldGrad.addColorStop(0.5, '#F6B21A');
  goldGrad.addColorStop(1, '#E87A0C');
  ctx.font = '900 185px "Fraunces", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = goldGrad;
  ctx.fillText('2027', W / 2, 520);

  // Titles
  ctx.font = '400 72px "Shrikhand", Georgia, serif';
  ctx.fillStyle = '#F6E6B8';
  ctx.fillText('Sugeng Enggal Warsa!', W / 2, 645);

  const greetingName = nama.trim() ? `, ${nama.trim()}` : '';
  ctx.font = '800 38px "Nunito", sans-serif';
  ctx.fillStyle = '#FBF0CC';
  ctx.fillText(`Selamat Tahun Baru 2027${greetingName}!`, W / 2, 720);

  if (harapan.trim()) {
    ctx.font = '600 30px "Nunito", sans-serif';
    ctx.fillStyle = 'rgba(247, 231, 181, 0.92)';
    const words = `“${harapan.trim()}”`.split(' ');
    let line = '';
    let y = 795;
    for (const word of words) {
      const testLine = line ? `${line} ${word}` : word;
      if (ctx.measureText(testLine).width > 900) {
        ctx.fillText(line, W / 2, y);
        line = word;
        y += 42;
      } else {
        line = testLine;
      }
    }
    if (line) ctx.fillText(line, W / 2, y);
  }

  ctx.font = '600 22px "Nunito", sans-serif';
  ctx.fillStyle = 'rgba(246, 230, 184, 0.78)';
  ctx.fillText('WIB · Yogyakarta · Happy New Year', W / 2, 1455);

  // Download PNG
  const link = document.createElement('a');
  link.download = 'kartu-tahun-baru-jogja-2027.png';
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
