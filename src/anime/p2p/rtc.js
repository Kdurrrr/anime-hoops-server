// WebRTC for "Play with someone nearby": one RTCPeerConnection with one reliable, ordered data channel ('game'),
// non-trickle: each side gathers ALL its ICE candidates first and hands over one complete description (the envelope),
// because the two descriptions travel by a short code, or by hand, once each way.
//   Offline (no rendezvous in reach): no ICE server at all - the devices' own (host) candidates, which is what two
//   devices on one network need. Online: one public STUN server is added, so two devices behind the same router's
//   public address can still find each other when the local route is refused.
// The browser hides a device's local address behind an mDNS name (xxxx.local); devices on one network resolve those.

export const STUN = 'stun:stun.cloudflare.com:3478';
// player servers (p2p/lobby.js) reach across the internet: a second STUN server, so a host can still be found when
// Cloudflare's is down (a STUN server only tells a page its own public address; no game traffic goes through it)
export const STUN2 = 'stun:stun.l.google.com:19302';
const GATHER_MS = 4000;                     // gathering stops here at the latest (a STUN server that never answers)

function gathered(pc, ms = GATHER_MS) {
  return new Promise((ok) => {
    if (pc.iceGatheringState === 'complete') return ok();
    let t = null;
    const done = () => { clearTimeout(t); pc.removeEventListener('icegatheringstatechange', on); pc.removeEventListener('icecandidate', cand); ok(); };
    const on = () => { if (pc.iceGatheringState === 'complete') done(); };
    const cand = (e) => { if (!e.candidate) done(); };
    pc.addEventListener('icegatheringstatechange', on);
    pc.addEventListener('icecandidate', cand);
    t = setTimeout(done, ms);
  });
}
const config = (online) => ({ iceServers: online === 'internet' ? [{ urls: [STUN, STUN2] }] : online ? [{ urls: STUN }] : [], iceCandidatePoolSize: 0 });
export const rtcAvailable = () => typeof globalThis.RTCPeerConnection === 'function';

/** The host: -> { pc, dc, sdp (the complete offer), accept(answerSdp), close() } */
export async function makeOffer({ online = false } = {}) {
  const pc = new RTCPeerConnection(config(online));
  const dc = pc.createDataChannel('game', { ordered: true });
  dc.binaryType = 'arraybuffer';
  await pc.setLocalDescription(await pc.createOffer());
  await gathered(pc);
  return {
    pc, dc, sdp: pc.localDescription.sdp,
    accept: (sdp) => pc.setRemoteDescription({ type: 'answer', sdp }),
    close: () => { try { dc.close(); } catch { /* (gone) */ } try { pc.close(); } catch { /* (gone) */ } },
  };
}

/** The guest: the host's offer -> { pc, sdp (the complete answer), channel: Promise<RTCDataChannel>, close() } */
export async function makeAnswer(offerSdp, { online = false } = {}) {
  const pc = new RTCPeerConnection(config(online));
  const channel = new Promise((ok) => pc.addEventListener('datachannel', (e) => { e.channel.binaryType = 'arraybuffer'; ok(e.channel); }, { once: true }));
  await pc.setRemoteDescription({ type: 'offer', sdp: offerSdp });
  await pc.setLocalDescription(await pc.createAnswer());
  await gathered(pc);
  return {
    pc, channel, sdp: pc.localDescription.sdp,
    close: () => { try { pc.close(); } catch { /* (gone) */ } },
  };
}

/** Resolves when the channel is open; rejects after ms, or when the connection fails. */
export function opened(pc, dc, ms = 20000) {
  return new Promise((ok, no) => {
    if (dc.readyState === 'open') return ok(dc);
    const t = setTimeout(() => no(new Error('timeout')), ms);
    dc.addEventListener('open', () => { clearTimeout(t); ok(dc); }, { once: true });
    pc.addEventListener('connectionstatechange', () => { if (pc.connectionState === 'failed') { clearTimeout(t); no(new Error('failed')); } });
  });
}
