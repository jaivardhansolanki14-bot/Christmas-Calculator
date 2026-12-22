const $ = (id) => document.getElementById(id);
const panel = $("history");

let tokens = [], past = [], ans = 0;
let done = false, inverse = false, deg = true;
let note = "", result = "";

/* ---------- Math parser (no eval) ---------- */
let i = 0;
const peek = () => tokens[i] || "";
const isNum = (t) => /^[\d.]$/.test(t);
const toRad = (x) => (deg ? (x * Math.PI) / 180 : x);
const fromRad = (x) => (deg ? (x * 180) / Math.PI : x);
const tidy = (x) => (Math.abs(x) < 1e-14 ? 0 : x);

const FN = {
  "(": (x) => x,
  "sin(": (x) => tidy(Math.sin(toRad(x))),
  "cos(": (x) => tidy(Math.cos(toRad(x))),
  "tan(": (x) => (tidy(Math.cos(toRad(x))) ? tidy(Math.tan(toRad(x))) : NaN),
  "sin⁻¹(": (x) => fromRad(Math.asin(x)),
  "cos⁻¹(": (x) => fromRad(Math.acos(x)),
  "tan⁻¹(": (x) => fromRad(Math.atan(x)),
  "ln(": Math.log,
  "log(": Math.log10,
  "√(": Math.sqrt,
};

function factorial(n) {
  if (n < 0 || n > 170 || !Number.isInteger(n)) return NaN;
  let r = 1;
  for (let k = 2; k <= n; k++) r *= k;
  return r;
}

function number() {
  let s = "";
  while (isNum(peek())) s += tokens[i++];
  return s ? Number(s) : NaN;
}

function primary() {
  if (isNum(peek())) return number();
  const t = tokens[i++] || "";
  if (t === "π") return Math.PI;
  if (t === "e") return Math.E;
  if (t === "Ans") return ans;
  if (!FN[t]) return NaN;
  const v = expression();
  if (peek() === ")") i++;
  return FN[t](v);
}

function postfix() {
  let v = primary();
  for (;;) {
    if (peek() === "!") { i++; v = factorial(v); }
    else if (peek() === "%") { i++; v /= 100; }
    else if (peek() === "E") {
      i++;
      const sign = peek() === "−" ? (i++, -1) : 1;
      v *= 10 ** (sign * number());
    } else return v;
  }
}

function power() {
  const v = postfix();
  if (peek() !== "^") return v;
  i++;
  return v ** unary();
}

function unary() {
  if (peek() === "−") { i++; return -unary(); }
  if (peek() === "+") { i++; return unary(); }
  return power();
}

function term() {
  let v = unary();
  for (;;) {
    const t = peek();
    if (t === "×") { i++; v *= unary(); }
    else if (t === "÷") { i++; v /= unary(); }
    else if (isNum(t) || FN[t] || ["π", "e", "Ans"].includes(t)) v *= power(); // 2π, 3(4)
    else return v;
  }
}

function expression() {
  let v = term();
  while (peek() === "+" || peek() === "−") {
    v = tokens[i++] === "+" ? v + term() : v - term();
  }
  return v;
}

/* ---------- Input ---------- */
const openCount = () =>
  tokens.filter((t) => t.endsWith("(")).length - tokens.filter((t) => t === ")").length;

const pretty = () =>
  tokens.map((t, k) =>
    /^[+−×÷]$/.test(t) && /[\d.)πes!%]$/.test(tokens[k - 1] || "") ? ` ${t} ` : t
  ).join("");

const toTokens = (s) => {
  const list = s.replace("e+", "E").replace("e-", "E−").replace("-", "−").split("");
  return s.startsWith("-") ? ["(", ...list, ")"] : list;
};

// what the Inv key switches to
const ALT = {
  "sin(": ["sin⁻¹("], "cos(": ["cos⁻¹("], "tan(": ["tan⁻¹("],
  "ln(": ["e", "^", "("], "log(": ["1", "0", "^", "("],
  "√(": ["^", "2"], "^": ["^", "(", "1", "÷"],
};

function add(list) {
  const key = list[0];
  if (done) {
    if (!["+", "−", "×", "÷", "^", "!", "%", "E"].includes(key)) tokens = [];
    done = false;
    note = "Ans = " + ans;
  }
  if (key === ")" && openCount() <= 0) return;
  if (key === "." && /\.\d*$/.test(tokens.join(""))) return;
  if (/^[+×÷]$/.test(key)) {
    while (/^[+−×÷]$/.test(tokens[tokens.length - 1])) tokens.pop();
  }
  if (list.length > 1 && isNum(key) && isNum(tokens[tokens.length - 1])) tokens.push("×");
  tokens.push(...list);
}

function equals() {
  if (done || !tokens.length) return;
  const expr = pretty() + ")".repeat(openCount());
  i = 0;
  let value = expression();
  if (i !== tokens.length) value = NaN;
  const ok = Number.isFinite(value);
  result = ok ? String(Number(value.toPrecision(12))) : "Error";
  note = expr + " =";
  done = true;
  if (ok) {
    ans = Number(result);
    past.unshift({ expr, result });
  }
  tokens = ok ? toTokens(result) : [];
}

function press(key) {
  panel.hidden = true;
  if (key === "=") equals();
  else if (key === "inv") inverse = !inverse;
  else if (key === "deg" || key === "rad") deg = key === "deg";
  else if (key === "clear" || key === "reset") {
    if (key === "reset" || done || !tokens.length) {
      tokens = [];
      note = "";
      done = false;
    } else tokens.pop();
  } else if (inverse && key === "Ans") add(["(", ...Math.random().toFixed(9), ")"]);
  else add((inverse && ALT[key]) || [key]);
  render();
}

/* ---------- Screen ---------- */
const altButtons = document.querySelectorAll("[data-alt]");
altButtons.forEach((b) => (b.dataset.base = b.textContent));
const keyButton = (k) => document.querySelector(`[data-k="${k}"]`);

function render() {
  const line = $("line");
  $("text").textContent = done ? result.replace("-", "−") : pretty() || "0";
  $("ghost").textContent = done ? "" : ")".repeat(Math.max(openCount(), 0));
  $("top").textContent = note;
  line.classList.toggle("long", line.textContent.length > 16);
  line.scrollLeft = line.scrollWidth;
  $("clear").textContent = done || !tokens.length ? "AC" : "CE";
  altButtons.forEach((b) => (b.textContent = inverse ? b.dataset.alt : b.dataset.base));
  keyButton("inv").classList.toggle("on", inverse);
  keyButton("deg").classList.toggle("on", deg);
  keyButton("rad").classList.toggle("on", !deg);
}

document.querySelector(".pad").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (b) press(b.dataset.k || b.textContent);
});

document.querySelector(".log").addEventListener("click", () => {
  panel.hidden = !panel.hidden;
  panel.replaceChildren(...past.map((item) => {
    const b = document.createElement("button");
    b.textContent = `${item.expr} = ${item.result}`;
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!done && isNum(tokens[tokens.length - 1])) add(["×"]);
      add(toTokens(item.result));
      panel.hidden = true;
      render();
    });
    return b;
  }));
  if (!past.length) panel.textContent = "No calculations yet";
});

// mouse clicks don't steal focus, so Enter always means "="
document.querySelector(".calc").addEventListener("mousedown", (e) => e.preventDefault());

const KEYS = { "*": "×", "/": "÷", "-": "−", Enter: "=", Backspace: "clear", Escape: "reset" };
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === "Enter" && e.target.tagName === "BUTTON") return;
  const key = KEYS[e.key] || e.key;
  if (!/^([\d.+−×÷^!%()=πe]|clear|reset)$/.test(key)) return;
  e.preventDefault();
  press(key);
});

/* ---------- Snowfall ---------- */
const canvas = $("snow");
const ctx = canvas.getContext("2d");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
let W, H, flakes, snowColor, last = 0;

const flake = (y = -5) => ({
  x: Math.random() * W, y, r: Math.random() * 1.8 + 0.8, p: Math.random() * 6,
});

function resize() {
  const d = window.devicePixelRatio || 1;
  W = innerWidth;
  H = innerHeight;
  canvas.width = W * d;
  canvas.height = H * d;
  ctx.setTransform(d, 0, 0, d, 0, 0);
  const count = Math.min(110, Math.floor((W * H) / 9000));
  flakes = Array.from({ length: count }, () => flake(Math.random() * H));
}

function snow(time) {
  const dt = still ? 0 : Math.min((time - last) / 1000, 0.05);
  last = time;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = snowColor;
  ctx.globalAlpha = 0.7;
  for (const f of flakes) {
    f.y += (16 + f.r * 14) * dt;
    f.p += dt;
    f.x += Math.sin(f.p) * 12 * dt;
    if (f.y > H + 5) Object.assign(f, flake());
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    ctx.fill();
  }
  requestAnimationFrame(snow);
}

/* ---------- Themes ---------- */
const dots = document.querySelectorAll(".themes button");

function setSkin(skin) {
  const root = document.documentElement;
  root.dataset.skin = skin;
  dots.forEach((d) => d.setAttribute("aria-pressed", d.dataset.skin === skin));
  snowColor = getComputedStyle(root).getPropertyValue("--snow").trim();
  try { localStorage.setItem("calc-skin", skin); } catch {}
}

dots.forEach((d) => d.addEventListener("click", () => setSkin(d.dataset.skin)));

let savedSkin = "dark";
try { savedSkin = localStorage.getItem("calc-skin") || savedSkin; } catch {}
setSkin(savedSkin);
addEventListener("resize", resize);
resize();
requestAnimationFrame(snow);
render();
