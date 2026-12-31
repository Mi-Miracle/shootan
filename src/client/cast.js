/*
 * Вкладка браузера гравця на екрані авто: приймає картинку й звук, які віддає public/cast.html. Вхід, куки й пароль лишаються в браузері, гра бачить лише те, що на вкладці.
 * Шукаємо браузер лише після того, як гравець натиснув «Мій акаунт». Звук іде крізь той самий кузов, що й решта магнітоли: гучність, глухість, бік.
 */
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
/** Стерео й пристойна якість: без цього розмовний кодек зводить музику в моно. */
export const rich = (sdp) => { const n = /a=rtpmap:(\d+) opus\//i.exec(sdp)?.[1]; return n ? sdp.replace(new RegExp(`(a=fmtp:${n} )`), '$1stereo=1;sprop-stereo=1;maxaveragebitrate=192000;') : sdp; };
/** Опис з'єднання, коли браузер уже знає всі свої адреси. */
async function whole(pc) { const end = Date.now() + 2500; while (pc.iceGatheringState !== 'complete' && Date.now() < end) await wait(50); return pc.localDescription.sdp; }
export class Cast {
  /** ctx(): звуковий рушій гри або null. */
  constructor(ctx) { this.ctx = ctx; this.on = this.seek = false; this.el = Object.assign(document.createElement('video'), { muted: true, autoplay: true, playsInline: true }); }
  /** Чекаємо на браузер, доки не вимкнуть: вкладку можна перевибрати. */
  async listen() {
    if (this.seek) return; this.seek = true; await fetch('/cast/offer').catch(() => {}); // колишню пропозицію викидаємо
    while (this.seek) { try { const { sdp } = await (await fetch('/cast/offer')).json(); if (sdp && this.seek) await this.meet(sdp); } catch { /* сервер зайнятий */ } await wait(this.on ? 2000 : 700); }
  }
  async meet(sdp) {
    this.drop(); const pc = (this.pc = new RTCPeerConnection()), S = new MediaStream(); pc.ontrack = (e) => { S.addTrack(e.track); if (e.track.kind === 'audio') this.wire(S); };
    pc.onconnectionstatechange = () => { if (this.pc !== pc) return; const s = pc.connectionState; if (s === 'connected') { this.on = true; this.el.srcObject = S; this.el.play().catch(() => {}); } else if (s === 'failed' || s === 'closed') this.drop(); else if (s === 'disconnected') setTimeout(() => { if (this.pc === pc && pc.connectionState !== 'connected') this.drop(); }, 4000); };
    pc.ondatachannel = ({ channel }) => { channel.onclose = () => { if (this.pc === pc) this.drop(); }; };
    await pc.setRemoteDescription({ type: 'offer', sdp }); const a = await pc.createAnswer(); await pc.setLocalDescription({ type: 'answer', sdp: rich(a.sdp) }); await fetch('/cast/answer', { method: 'POST', body: await whole(pc) });
  }
  wire(S) { const c = this.ctx(); if (!c) return; this.src?.disconnect(); if (!this.g) { this.f = c.createBiquadFilter(); this.f.type = 'lowpass'; this.g = c.createGain(); this.g.gain.value = 0; this.p = c.createStereoPanner(); this.f.connect(this.g).connect(this.p).connect(c.destination); } this.src = c.createMediaStreamSource(S); this.src.connect(this.f); }
  sound(k, air) { if (!this.g) return; const t = this.g.context.currentTime; this.g.gain.setTargetAtTime(k, t, 0.07); this.f.frequency.setTargetAtTime(air?.cut ?? 20000, t, 0.08); this.p.pan.setTargetAtTime(air?.pan ?? 0, t, 0.07); }
  drop() { this.on = false; const pc = this.pc; this.pc = null; pc?.close(); this.src?.disconnect(); this.src = null; this.el.srcObject = null; }
  stop() { this.seek = false; this.drop(); }
}
