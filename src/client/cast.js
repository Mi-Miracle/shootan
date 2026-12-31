/*
 * Вкладка браузера гравця на екрані авто: приймає картинку й звук, які віддає public/cast.html. Вхід, куки й пароль лишаються в браузері, гра бачить лише те, що на вкладці.
 * Шукаємо браузер, щойно в магнітолі ввімкнено Ютуб: після перезапуску гри чи обриву вкладка, яку вже показують, вертається сама. ask: гравець натиснув «Мій акаунт» і ще вибирає вкладку. Звук іде крізь той самий кузов, що й решта магнітоли: гучність, глухість, бік.
 */
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
/** Стерео й пристойна якість: без цього розмовний кодек зводить музику в моно. */
export const rich = (sdp) => { const n = /a=rtpmap:(\d+) opus\//i.exec(sdp)?.[1]; return n ? sdp.replace(new RegExp(`(a=fmtp:${n} )`), '$1stereo=1;sprop-stereo=1;maxaveragebitrate=192000;') : sdp; };
/** Картинка чітка від першої миті: без цього браузер починає з 300 кбіт/с і довго розганяється, хоча обидві програми на одному комп'ютері. */
export function crisp(sdp) {
  const Q = 'x-google-start-bitrate=12000;x-google-min-bitrate=4000;x-google-max-bitrate=25000'; for (const [line, n] of [...sdp.matchAll(/a=rtpmap:(\d+) (?:VP8|VP9|H264|H265|AV1)\/90000/g)]) { const f = `a=fmtp:${n} `; sdp = sdp.includes(f) ? sdp.replace(f, `${f}${Q};`) : sdp.replace(line, `${line}\r\n${f}${Q}`); } return sdp;
}
/** Точка в рамці box ({ left, top, width, height }) як частки картинки w×h, вписаної в неї, або null, коли це чорне поле. */
export function spotOn(x, y, box, w, h) { const k = Math.min(box.width / w, box.height / h), u = (x - box.left - (box.width - w * k) / 2) / (w * k), v = (y - box.top - (box.height - h * k) / 2) / (h * k); return u >= 0 && u <= 1 && v >= 0 && v <= 1 ? { x: +u.toFixed(5), y: +v.toFixed(5) } : null; }
/** Опис з'єднання, коли браузер уже знає всі свої адреси. */
async function whole(pc) { const end = Date.now() + 2500; while (pc.iceGatheringState !== 'complete' && Date.now() < end) await wait(50); return pc.localDescription.sdp; }
export class Cast {
  /** ctx(): звуковий рушій гри або null. */
  constructor(ctx) { this.ctx = ctx; this.on = this.seek = this.ask = false; this.el = Object.assign(document.createElement('video'), { muted: true, autoplay: true, playsInline: true }); this.hand = false; this.pic = document.createElement('canvas'); this.g2 = this.pic.getContext('2d', { alpha: false }); this.mouse(this.pic); }
  /** Миша на картинці йде у вкладку браузера (розширення tools/remote). */
  mouse(E) {
    let down = false, last = 0; const at = (e) => this.on && this.hand && this.el.videoWidth ? spotOn(e.clientX, e.clientY, E.getBoundingClientRect(), this.el.videoWidth, this.el.videoHeight) : null, on = (type, f) => E.addEventListener(type, (e) => { const p = at(e); if (p) f(e, p); });
    on('pointerdown', (e, p) => { if (e.button !== 0) return; e.preventDefault(); down = true; E.setPointerCapture(e.pointerId); const near = this.tap && e.timeStamp - this.tap.t < 400 && Math.hypot(e.clientX - this.tap.x, e.clientY - this.tap.y) < 6; this.tap = { t: e.timeStamp, x: e.clientX, y: e.clientY, n: near ? this.tap.n + 1 : 1 }; this.tell({ k: 'move', ...p }); this.tell({ k: 'down', ...p, n: this.tap.n }); this.last = p; });
    on('pointermove', (e, p) => { this.last = p; if (e.timeStamp - last < 40) return; last = e.timeStamp; this.tell({ k: down ? 'drag' : 'move', ...p }); });
    for (const type of ['pointerup', 'pointercancel']) E.addEventListener(type, (e) => { if (!down) return; down = false; this.tell({ k: 'up', ...(at(e) ?? this.last), n: this.tap.n }); }); // відпустили поза картинкою: кнопка у вкладці не має лишитися натиснутою
    E.addEventListener('wheel', (e) => { const p = at(e); if (p) this.tell({ k: 'wheel', ...p, dy: e.deltaMode === 1 ? e.deltaY * 40 : e.deltaY }); }, { passive: true });
  }
  tell(m) { if (this.chan?.readyState === 'open') this.chan.send(JSON.stringify(m)); }
  /** Кадр зменшуємо самі до того розміру, у якому його видно (px): монітор авто малий, і без цього дрібний текст кришиться. */
  draw(px) {
    const v = this.el, W = v.videoWidth; if (!W) return; const w = Math.min(W, Math.max(256, Math.ceil(px / 64) * 64)), h = Math.round(w * v.videoHeight / W), P = this.pic, n = v.currentTime; if (P.width === w && P.height === h && n === this.shown) return; this.shown = n;
    if (P.width !== w || P.height !== h) { P.width = w; P.height = h; } this.g2.imageSmoothingQuality = 'high'; this.g2.drawImage(v, 0, 0, w, h);
  }
  /** Чекаємо на браузер весь час: вкладку можна перевибрати, а зв'язок поновити. */
  async listen() {
    if (this.seek) return; this.seek = true;
    while (this.seek) { try { const { sdp } = await (await fetch('/cast/offer')).json(); if (sdp && this.seek) await this.meet(sdp); } catch { /* сервер зайнятий */ } await wait(this.ask ? 700 : 2000); }
  }
  async meet(sdp) {
    this.drop(); const pc = (this.pc = new RTCPeerConnection()), S = new MediaStream(); pc.ontrack = (e) => { S.addTrack(e.track); if (e.track.kind === 'audio') this.wire(S); };
    pc.onconnectionstatechange = () => { if (this.pc !== pc) return; const s = pc.connectionState; if (s === 'connected') { this.on = true; this.ask = false; this.el.srcObject = S; this.el.play().catch(() => {}); } else if (s === 'failed' || s === 'closed') this.drop(); else if (s === 'disconnected') setTimeout(() => { if (this.pc === pc && pc.connectionState !== 'connected') this.drop(); }, 4000); };
    pc.ondatachannel = ({ channel }) => { this.chan = channel; channel.onmessage = (e) => { try { this.hand = JSON.parse(e.data).hand === true; } catch { /* чуже */ } }; channel.onclose = () => { if (this.pc === pc) this.drop(); }; };
    await pc.setRemoteDescription({ type: 'offer', sdp }); const a = await pc.createAnswer(); await pc.setLocalDescription({ type: 'answer', sdp: crisp(rich(a.sdp)) }); await fetch('/cast/answer', { method: 'POST', body: await whole(pc) });
  }
  wire(S) { const c = this.ctx(); if (!c) return; this.src?.disconnect(); if (!this.g) { this.f = c.createBiquadFilter(); this.f.type = 'lowpass'; this.g = c.createGain(); this.g.gain.value = 0; this.p = c.createStereoPanner(); this.f.connect(this.g).connect(this.p).connect(c.destination); } this.src = c.createMediaStreamSource(S); this.src.connect(this.f); }
  sound(k, air) { if (!this.g) return; const t = this.g.context.currentTime; this.g.gain.setTargetAtTime(k, t, 0.07); this.f.frequency.setTargetAtTime(air?.cut ?? 20000, t, 0.08); this.p.pan.setTargetAtTime(air?.pan ?? 0, t, 0.07); }
  drop() { this.on = this.hand = false; this.chan = null; const pc = this.pc; this.pc = null; pc?.close(); this.src?.disconnect(); this.src = null; this.el.srcObject = null; }
  /** Гравець від'єднав браузер: кажемо про це сторінці, інакше вона під'єдналася б знову. */
  stop() { this.ask = false; this.tell({ k: 'bye' }); const pc = this.pc; this.pc = null; this.drop(); setTimeout(() => pc?.close(), 400); }
}
