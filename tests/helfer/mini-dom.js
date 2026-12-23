'use strict';
/* Kleiner DOM-Ersatz für die Tests: liest innerHTML, kennt einfache Selektoren (tag, #id, .klasse, [attr="wert"], Verkettung, Komma) und lässt Ereignisse bis zum Dokument steigen. Keine Abhängigkeit. */
const LEER = ['area', 'br', 'hr', 'img', 'input', 'link', 'meta', 'path', 'circle', 'rect', 'ellipse', 'stop'];
const ZEICHEN = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': '\'' };
const klar = (s) => s.replace(/&(amp|lt|gt|quot|#39);/g, (m) => ZEICHEN[m]);

class Ziel {
  constructor() { this.hoerer = {}; }
  addEventListener(art, f) { (this.hoerer[art] = this.hoerer[art] || []).push(f); }
  dispatchEvent(e) {
    if (!e.target) e.target = this;
    for (let k = this; k; k = k.parentNode || (k !== k.dokument && k.dokument) || null) (k.hoerer[e.type] || []).slice().forEach((f) => f.call(k, e));
    return true;
  }
}
class Element extends Ziel {
  constructor(tag, dokument) {
    super();
    this.tagName = tag; this.dokument = dokument; this.kinder = []; this.parentNode = null; this.attr = {}; this.eigen = '';
    const stil = {};
    this.style = Object.assign(stil, { setProperty: (k, v) => { stil[k] = v; } });
    const el = this;
    this.classList = {
      add: (...n) => { el.className = [...new Set(el.className.split(/\s+/).filter(Boolean).concat(n))].join(' '); },
      remove: (...n) => { el.className = el.className.split(/\s+/).filter((x) => x && !n.includes(x)).join(' '); },
      contains: (n) => el.className.split(/\s+/).includes(n),
      toggle: (n, an) => { const soll = an === undefined ? !el.classList.contains(n) : an; el.classList[soll ? 'add' : 'remove'](n); return soll; }
    };
  }
  get className() { return this.attr.class || ''; }
  set className(v) { this.attr.class = v; }
  get id() { return this.attr.id || ''; }
  set id(v) { this.attr.id = v; }
  get value() { return this.wert !== undefined ? this.wert : this.attr.value || ''; }
  set value(v) { this.wert = String(v); }
  getAttribute(n) { return n in this.attr ? this.attr[n] : null; }
  setAttribute(n, v) { this.attr[n] = String(v); }
  appendChild(k) { k.parentNode = this; this.kinder.push(k); return k; }
  remove() { if (this.parentNode) this.parentNode.kinder = this.parentNode.kinder.filter((k) => k !== this); this.parentNode = null; }
  contains(k) { for (let x = k; x; x = x.parentNode) if (x === this) return true; return false; }
  focus() { this.dokument.activeElement = this; }
  select() {}
  scrollIntoView() {}
  setPointerCapture() {}
  click() { this.dispatchEvent({ type: 'click' }); }
  get lastChild() { return this.kinder[this.kinder.length - 1]; }
  get textContent() { return this.eigen + this.kinder.map((k) => k.textContent).join(''); }
  set textContent(v) { this.kinder = []; this.eigen = String(v); }
  get innerHTML() { return this.quelle || ''; }
  set innerHTML(h) {
    this.quelle = h; this.kinder = []; this.eigen = '';
    if (this.dokument.activeElement && !this.dokument.body.contains(this.dokument.activeElement)) this.dokument.activeElement = this.dokument.body;
    let hier = this;
    for (const m of h.matchAll(/<\/([\w-]+)>|<([a-zA-Z][\w-]*)((?:\s+[\w:-]+(?:="[^"]*")?)*)\s*(\/?)>|([^<]+)/g)) {
      if (m[1]) {
        if (hier.tagName !== m[1]) throw new Error('Falsch geschachtelt: </' + m[1] + '> in <' + hier.tagName + '>');
        hier = hier.parentNode;
      } else if (m[2]) {
        const k = new Element(m[2], this.dokument);
        for (const a of (m[3] || '').matchAll(/([\w:-]+)(?:="([^"]*)")?/g)) k.attr[a[1]] = klar(a[2] || '');
        hier.appendChild(k);
        if (!m[4] && !LEER.includes(m[2])) hier = k;
      } else { const t = new Element('#text', this.dokument); t.eigen = klar(m[5]); hier.appendChild(t); }
    }
    if (hier !== this) throw new Error('Nicht geschlossen: <' + hier.tagName + '>');
  }
  passt(sel) {
    return sel.split(',').some((s) => {
      const teile = s.trim().match(/[#.]?[\w-]+|\[[^\]]+\]/g) || [];
      return teile.every((t) => {
        if (t[0] === '#') return this.id === t.slice(1);
        if (t[0] === '.') return this.classList.contains(t.slice(1));
        if (t[0] === '[') { const a = /\[([\w-]+)(?:="([^"]*)")?\]/.exec(t); return a[1] in this.attr && (a[2] === undefined || this.attr[a[1]] === a[2]); }
        return this.tagName === t;
      });
    });
  }
  closest(sel) { for (let k = this; k; k = k.parentNode) if (k.passt(sel)) return k; return null; }
  querySelectorAll(sel) { return this.kinder.flatMap((k) => (k.passt(sel) ? [k] : []).concat(k.querySelectorAll(sel))); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
}
class Dokument extends Ziel {
  constructor() {
    super();
    this.dokument = this; this.hidden = false;
    this.documentElement = new Element('html', this); this.documentElement.scrollHeight = 600;
    this.body = this.documentElement.appendChild(new Element('body', this));
    this.activeElement = this.body;
  }
  createElement(tag) { return new Element(tag, this); }
  getElementById(id) { return this.documentElement.querySelector('#' + id); }
  querySelector(s) { return this.documentElement.querySelector(s); }
  querySelectorAll(s) { return this.documentElement.querySelectorAll(s); }
  execCommand() { return true; }
}
module.exports = { Dokument, Element };
