// The pilot's logbook (L in flight): all twelve missions with their kind, aircraft, stars earned
// and best score, the one being flown highlighted, so the campaign is one glance away mid-sortie.
const KIND = [
  ['pickup', 'Rescue'], ['douse', 'Fire'], ['photo', 'Survey'], ['drop', 'Cargo'], ['refuel', 'Ferry'], ['rings', 'Rings'], ['land', 'Landing'],
];

export function missionKind(m) {
  const types = new Set(m.steps.map((s) => s.type));
  for (const [t, label] of KIND) if (types.has(t)) return label;
  return 'Flight';
}

export function drawLogbook(g, x, y, w, book) {
  const rows = book.missions.length;
  const h = 40 + rows * 19;
  g.fillStyle = 'rgba(8,16,24,0.76)'; g.beginPath(); g.roundRect(x, y, w, h, 12); g.fill();
  g.strokeStyle = 'rgba(255,207,107,0.5)'; g.lineWidth = 1.5; g.stroke();
  const stars = Object.values(book.progress.stars).reduce((a, b) => a + b, 0);
  g.textAlign = 'left'; g.fillStyle = '#ffcf6b'; g.font = 'bold 12px system-ui, sans-serif';
  g.fillText('PILOT LOGBOOK', x + 12, y + 20);
  g.textAlign = 'right'; g.fillText(`★ ${stars}/${rows * 3}`, x + w - 12, y + 20);
  book.missions.forEach((m, i) => {
    const yy = y + 42 + i * 19;
    const here = m.id === book.current;
    if (here) { g.fillStyle = 'rgba(255,207,107,0.18)'; g.fillRect(x + 6, yy - 13, w - 12, 18); }
    g.textAlign = 'left'; g.font = here ? 'bold 12px system-ui, sans-serif' : '12px system-ui, sans-serif';
    g.fillStyle = here ? '#fff' : '#dfe9f0';
    let name = `${m.id}. ${m.name}`;
    while (name.length > 6 && g.measureText(name).width > w - 112) name = name.slice(0, -1);
    g.fillText(name === `${m.id}. ${m.name}` ? name : `${name.trimEnd()}…`, x + 10, yy);
    g.fillStyle = '#8fb3c8'; g.font = '11px system-ui, sans-serif';
    g.fillText(missionKind(m), x + w - 96, yy);
    const got = book.progress.stars[m.id] || 0;
    for (let k = 0; k < 3; k++) {
      g.fillStyle = k < got ? '#ffcf6b' : 'rgba(255,255,255,0.18)';
      g.beginPath(); g.arc(x + w - 38 + k * 11, yy - 4, 4, 0, Math.PI * 2); g.fill();
    }
  });
  g.textAlign = 'left';
}
