// Adds the sky glow, sparkles and the string of Christmas lights to every flyer (same layout each render).
(() => {
  const W = innerWidth, H = innerHeight;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const sky = document.createElement("div");
  sky.className = "sky";
  document.body.prepend(sky);
  for (let i = 0; i < Math.round((W * H) / 26000); i++) {
    const s = document.createElement("i");
    const r = rnd();
    s.className = "spark" + (r < 0.45 ? " s" : r > 0.85 ? " g" : "");
    s.style.left = `${rnd() * W}px`;
    s.style.top = `${120 + rnd() * (H - 160)}px`;
    s.style.opacity = String(0.25 + rnd() * 0.6);
    sky.appendChild(s);
  }
  // lights: a sagging wire with bulbs in red, gold, green, white
  const colors = ["#E23B3B", "#F4B41A", "#1F8A4C", "#FFF8E8"];
  const n = Math.round(W / 70);
  let path = `M -20 20`;
  let bulbs = "";
  for (let i = 0; i < n; i++) {
    const x0 = -20 + (i * (W + 40)) / n, x1 = -20 + ((i + 1) * (W + 40)) / n;
    path += ` Q ${(x0 + x1) / 2} 60 ${x1} 20`;
    const bx = (x0 + x1) / 2, by = 40;
    const c = colors[i % colors.length];
    bulbs += `<g transform="rotate(${i % 2 ? 8 : -8} ${bx} ${by})"><rect x="${bx - 6}" y="${by - 4}" width="12" height="10" rx="2" fill="#2a2f3a"/><ellipse cx="${bx}" cy="${by + 22}" rx="11" ry="17" fill="${c}"/><ellipse cx="${bx}" cy="${by + 22}" rx="26" ry="30" fill="${c}" opacity=".22"/></g>`;
  }
  const lights = document.createElement("div");
  lights.className = "lights";
  lights.innerHTML = `<svg width="100%" height="120" viewBox="0 0 ${W} 120"><path d="${path}" stroke="#2a2f3a" stroke-width="4" fill="none"/>${bulbs}</svg>`;
  document.body.appendChild(lights);
})();
