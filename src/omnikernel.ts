/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * GeoSigma TCDS · OmniKernel Unified Engine
 * Teoría Cromodinámica Sincrónica — Genaro Carrasco Ozuna
 * ORCID: 0009-0005-6358-9910 · DOI: 10.5281/zenodo.18712553
 */

export const USGS_DAY_URL = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson";
export const USGS_WEEK_25_URL = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson";

export const OMNIKERNEL_CONFIG = {
  USGS_DIAS_BVALUE: 60,
  USGS_DIAS_ALERTAS: 14,
  MAG_MIN_BVALUE: 2.5,
  MAG_MIN_ALERTAS: 4.5,
  TOP_ZONAS: 12,
  PSI_NUCLEACION: 3.5,
  PSI_DISIPACION: 1.5,
  BVALUE_CRITICO: 0.7,
  VFT_ALERTA: 0.70,
  VFT_WATCH: 0.45,
  EPSILON: 1e-4,
  UMBRAL_EVETO: -0.05,
  MIN_EVENTOS_BVALUE: 15,
  ZONA_FOCAL_LAT: 18.85,
  ZONA_FOCAL_LON: -97.10,
  ZONA_FOCAL_RADIO_KM: 300,
  TIMEOUT_MS: 18000,
  FIREBASE_URL: "https://geozigma-964d1-default-rtdb.firebaseio.com/omnikernel_status.json",
} as const;

export type DataSourceMode = "live" | "firebase";
export type OmniLang = "es" | "en" | "ja";

export interface EventoHistorico {
  id?: string;
  timestamp: string;
  magnitud: number;
  profundidad: number;
  titulo?: string;
  url?: string;
}

export interface Region {
  id?: string;
  nombre: string;
  estado: "Normal" | "En Observación" | "Crítico";
  tcds_state?: "NUCLEACIÓN" | "DISIPACIÓN" | "NORMAL";
  score_tcds: number; // 1-10
  psi?: number;
  b_local?: number;
  mag_max: number;
  profundidad_media_km: number;
  n_eventos: number;
  lat?: number;
  lng?: number;
  focal?: boolean;
  dist_km?: number;
  latest_timestamp_utc?: string;
  historial?: EventoHistorico[];
}

export interface GextMetrics {
  Kp: number | null;
  Dst: number | null;
  P_sw: number | null;
  G_ext: number;
  fuente: string;
}

export interface AvecMetrics {
  A_vec: number;
  fase_deg: number;
  es_syzygy: boolean;
  sf: number;
  sd: number;
  ss: number;
}

export interface HmagMetrics {
  b_value: number;
  H_mag: number;
  ICG: number;
  n: number;
  conf: "alta" | "media" | "baja" | "sin_datos" | "remota";
}

export interface EvetoResult {
  ok: boolean;
  dH: number;
  H: number;
  pen: string[];
  bon: string[];
}

export interface Serie7dPoint {
  date: string;
  vft: number;
  b: number;
  ICG: number;
  n: number;
}

export interface FocalZoneItem {
  name: string;
  state: string;
  score: number;
  psi: number;
  mag: number;
  count: number;
  lat?: number;
  lon?: number;
  dist_km: number;
  focal: boolean;
  latest_timestamp_utc?: string;
}

export interface OmniKernelMetrics {
  source_mode: DataSourceMode;
  source_label: string;
  estado_tcds: "OPERACIONAL" | "WATCH" | "CRÍTICO";
  nivel: 1 | 2 | 3;
  vft: number;
  psi: number;
  b_value: number;
  gext: GextMetrics;
  avec: AvecMetrics;
  hmag: HmagMetrics;
  eveto: EvetoResult;
  serie_7d: Serie7dPoint[];
  focal_zonas: FocalZoneItem[];
  top_zonas_tcds: FocalZoneItem[];
  session_id: string;
  config_hash: string;
}

export interface TectonicData {
  estado_global: string;
  timestamp_utc: string;
  fuente?: string;
  metricas: {
    vft: number;
    b_value: number;
  };
  mapa_global: Region[];
  omnikernel?: OmniKernelMetrics;
}

export const OMNI_LABELS: Record<
  OmniLang,
  {
    subtitle: string;
    liveMode: string;
    firebaseMode: string;
    operacional: string;
    watch: string;
    critical: string;
    vft: string;
    psi: string;
    bvalue: string;
    gext: string;
    avec: string;
    evetoOk: string;
    evetoFail: string;
    focalTitle: string;
    focalEmpty: string;
    trace: string;
    emergency: string;
  }
> = {
  es: {
    subtitle: "Sistema de Dinámica Cortical · OmniKernel Unified",
    liveMode: "Motor en vivo (USGS + NOAA + efemérides)",
    firebaseMode: "Backend Firebase remoto",
    operacional: "OPERACIONAL",
    watch: "WATCH",
    critical: "CRÍTICO",
    vft: "VFT — Fragilidad",
    psi: "Ψ — Ecuación TCDS",
    bvalue: "b-value G-R",
    gext: "G_ext",
    avec: "A_vec",
    evetoOk: "Señal validada por E-Veto",
    evetoFail: "Silencio por E-Veto",
    focalTitle: "Zona focal · Orizaba-Córdoba-Ixtaczoquitlán",
    focalEmpty: "Sin actividad focal detectada en el radio de 300 km.",
    trace: "Trazabilidad forense",
    emergency: "Números de emergencia",
  },
  en: {
    subtitle: "Tectonic Cortical Dynamics System · OmniKernel Unified",
    liveMode: "Live engine (USGS + NOAA + ephemerides)",
    firebaseMode: "Remote Firebase backend",
    operacional: "OPERATIONAL",
    watch: "WATCH",
    critical: "CRITICAL",
    vft: "VFT — Vulnerability",
    psi: "Ψ — TCDS Equation",
    bvalue: "b-value G-R",
    gext: "G_ext",
    avec: "A_vec",
    evetoOk: "Signal validated by E-Veto",
    evetoFail: "Silence by E-Veto",
    focalTitle: "Focal zone · Orizaba-Córdoba-Ixtaczoquitlán",
    focalEmpty: "No focal activity detected inside the 300 km radius.",
    trace: "Forensic traceability",
    emergency: "Emergency numbers",
  },
  ja: {
    subtitle: "地殻変動システム · OmniKernel Unified",
    liveMode: "ライブ解析 (USGS + NOAA + 天文要素)",
    firebaseMode: "Firebase リモート",
    operacional: "稼働中",
    watch: "監視中",
    critical: "危険",
    vft: "VFT — 脆弱性",
    psi: "Ψ — TCDS 式",
    bvalue: "b-value G-R",
    gext: "G_ext",
    avec: "A_vec",
    evetoOk: "E-Veto により信号確認済み",
    evetoFail: "E-Veto により沈黙",
    focalTitle: "焦点ゾーン · Orizaba-Córdoba-Ixtaczoquitlán",
    focalEmpty: "半径300km以内で焦点活動は検出されませんでした。",
    trace: "フォレンジック追跡性",
    emergency: "緊急連絡先",
  },
};

function safeNumber(value: unknown, fallback = 0): number {
  if (value === null || value === undefined || value === "") return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function safeNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371.0;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.asin(Math.sqrt(Math.max(0, a)));
}

export async function sha256Hex(input: string): Promise<string> {
  if (typeof window !== "undefined" && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await window.crypto.subtle.digest("SHA-256", encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  // Deterministic fallback hash if subtle crypto is unavailable
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, "0");
  const part2 = (h2 >>> 0).toString(16).padStart(8, "0");
  return (part1 + part2).repeat(4);
}

export async function getConfigHash(): Promise<string> {
  const sortedKeys = Object.keys(OMNIKERNEL_CONFIG).sort();
  const canonical: Record<string, unknown> = {};
  sortedKeys.forEach((k) => {
    canonical[k] = (OMNIKERNEL_CONFIG as Record<string, unknown>)[k];
  });
  return sha256Hex(JSON.stringify(canonical));
}

export function calcAvec(nowDate = new Date()): AvecMetrics {
  const epochJ2000 = Date.UTC(2000, 0, 1, 12, 0, 0);
  const jd = (nowDate.getTime() - epochJ2000) / 86400000.0;
  const modPos = (val: number, period: number) => ((val % period) + period) % period;

  const fase = (2 * Math.PI * modPos(jd, 29.53059)) / 29.53059;
  const anom = (2 * Math.PI * modPos(jd, 27.5545)) / 27.5545;
  const elon = (2 * Math.PI * (modPos(jd, 365.25) - 3.0)) / 365.25;

  const sf = Math.sqrt(Math.max(0, 1.0 - Math.abs(Math.cos(fase))));
  const sd = 1.0 - 0.5 * (1.0 - Math.cos(anom));
  const ss = 0.5 * (1.0 + Math.cos(elon));
  const A_vec = Number((0.45 * sf + 0.25 * sd + 0.30 * ss).toFixed(4));
  const deg = modPos((fase * 180) / Math.PI, 360);
  const es_syzygy = deg < 15 || deg > 345 || (deg > 165 && deg < 195);

  return {
    A_vec,
    fase_deg: Number(deg.toFixed(1)),
    es_syzygy,
    sf: Number(sf.toFixed(4)),
    sd: Number(sd.toFixed(4)),
    ss: Number(ss.toFixed(4)),
  };
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 9000): Promise<any | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function fetchGext(): Promise<GextMetrics> {
  const res: GextMetrics = {
    Kp: null,
    Dst: null,
    P_sw: null,
    G_ext: 0.15,
    fuente: "fallback",
  };

  const [kpData, dstData, swData] = await Promise.all([
    fetchJsonWithTimeout("https://services.swpc.noaa.gov/json/planetary_k_index_1m.json", 7000),
    fetchJsonWithTimeout("https://services.swpc.noaa.gov/json/geospace/geospace_dst_1-hour.json", 7000),
    fetchJsonWithTimeout("https://services.swpc.noaa.gov/json/rtsw/rtsw_wind_1m.json", 7000),
  ]);

  if (Array.isArray(kpData) && kpData.length > 0) {
    const vals = kpData
      .slice(-3)
      .map((x: any) => safeNullableNumber(x?.kp_index))
      .filter((v): v is number => v !== null);
    if (vals.length > 0) {
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      res.Kp = Number(mean.toFixed(2));
    }
  }

  if (Array.isArray(dstData) && dstData.length > 0) {
    const vals = dstData
      .slice(-3)
      .map((x: any) => safeNullableNumber(x?.dst))
      .filter((v): v is number => v !== null);
    if (vals.length > 0) {
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      res.Dst = Number(mean.toFixed(2));
    }
  }

  if (Array.isArray(swData) && swData.length > 0) {
    const ps: number[] = [];
    swData.slice(-5).forEach((x: any) => {
      const pd = safeNullableNumber(x?.proton_density);
      const pv = safeNullableNumber(x?.proton_speed);
      if (pd !== null && pv !== null) {
        ps.push(pd * pv * pv * 1.67e-6);
      }
    });
    if (ps.length > 0) {
      const mean = ps.reduce((a, b) => a + b, 0) / ps.length;
      res.P_sw = Number(mean.toFixed(3));
    }
  }

  const comps: Array<[number, number]> = [];
  if (res.Kp !== null) comps.push([Math.min(1.0, res.Kp / 9.0), 0.50]);
  if (res.Dst !== null) comps.push([Math.min(1.0, Math.abs(res.Dst) / 150.0), 0.35]);
  if (res.P_sw !== null) comps.push([Math.min(1.0, res.P_sw / 25.0), 0.15]);

  if (comps.length > 0) {
    const weightSum = comps.reduce((acc, [, w]) => acc + w, 0);
    const weighted = comps.reduce((acc, [v, w]) => acc + v * w, 0) / weightSum;
    res.G_ext = Number(Math.max(0.05, weighted).toFixed(4));
    res.fuente = "NOAA_SWPC";
  }

  return res;
}

export function calcHmag(features: any[]): HmagMetrics {
  if (!features || features.length === 0) {
    return { b_value: 1.0, H_mag: 0.5, ICG: 1.0, n: 0, conf: "sin_datos" };
  }

  const mags: number[] = [];
  features.forEach((f) => {
    const mag = safeNullableNumber(f?.properties?.mag);
    if (mag !== null && mag >= OMNIKERNEL_CONFIG.MAG_MIN_BVALUE) {
      mags.push(mag);
    }
  });

  const n = mags.length;
  if (n < OMNIKERNEL_CONFIG.MIN_EVENTOS_BVALUE) {
    return { b_value: 1.0, H_mag: 0.5, ICG: 1.0, n, conf: "baja" };
  }

  const conf: HmagMetrics["conf"] = n >= 100 ? "alta" : n >= 30 ? "media" : "baja";
  const mp = mags.reduce((a, b) => a + b, 0) / n;
  const den = mp - (OMNIKERNEL_CONFIG.MAG_MIN_BVALUE - 0.05);
  const rawB = den > 0 ? Math.max(0.2, Math.min(2.5, Math.LOG10E / den)) : 1.0;
  const b_value = Number(rawB.toFixed(4));
  const H_mag = Number(Math.min(1.0, Math.max(0.05, b_value)).toFixed(4));
  const ICG =
    b_value < OMNIKERNEL_CONFIG.BVALUE_CRITICO
      ? Number(Math.min(1.0, b_value / OMNIKERNEL_CONFIG.BVALUE_CRITICO).toFixed(4))
      : 1.0;

  return { b_value, H_mag, ICG, n, conf };
}

export function calcPsi(
  G: number,
  A: number,
  H: number
): { psi: number; vft: number; estado: "OPERACIONAL" | "WATCH" | "CRÍTICO"; nivel: 1 | 2 | 3 } {
  const psi = Number(((G * (1.0 + A)) / (H + OMNIKERNEL_CONFIG.EPSILON)).toFixed(4));
  const vft = Number((1.0 / (1.0 + Math.exp(-0.8 * (psi - 3.0)))).toFixed(4));

  let estado: "OPERACIONAL" | "WATCH" | "CRÍTICO" = "OPERACIONAL";
  let nivel: 1 | 2 | 3 = 1;

  if (vft >= OMNIKERNEL_CONFIG.VFT_ALERTA) {
    estado = "CRÍTICO";
    nivel = 3;
  } else if (vft >= OMNIKERNEL_CONFIG.VFT_WATCH) {
    estado = "WATCH";
    nivel = 2;
  }

  return { psi, vft, estado, nivel };
}

export function calcEveto(vft: number, b: number, n: number, syz: boolean): EvetoResult {
  const pn = Math.min(0.95, Math.max(0.01, vft));
  const pd = Math.min(0.95, Math.max(0.01, 1.0 - vft)) * 0.7;
  const pN = Math.max(0.01, 1.0 - pn - pd);
  const tot = pn + pd + pN;
  const probs = [pn / tot, pd / tot, pN / tot];
  const H = -probs.reduce((acc, p) => (p > 0 ? acc + p * Math.log2(p) : acc), 0);
  let dH = H - Math.log2(3);

  const pen: string[] = [];
  const bon: string[] = [];

  if (n < OMNIKERNEL_CONFIG.MIN_EVENTOS_BVALUE) {
    dH += 0.15;
    pen.push("datos_insuf");
  }
  if (b === 1.0 && n < 10) {
    dH += 0.10;
    pen.push("bvalue_fallback");
  }
  if (syz) {
    dH -= 0.08;
    bon.push("syzygy");
  }
  if (b < OMNIKERNEL_CONFIG.BVALUE_CRITICO) {
    dH -= 0.05;
    bon.push("bvalue_critico");
  }

  return {
    ok: dH <= OMNIKERNEL_CONFIG.UMBRAL_EVETO,
    dH: Number(dH.toFixed(6)),
    H: Number(H.toFixed(6)),
    pen,
    bon,
  };
}

export function calcSerie7d(features: any[]): Serie7dPoint[] {
  const now = new Date();
  const serie: Serie7dPoint[] = [];

  for (let i = 6; i >= 0; i--) {
    const target = new Date(now.getTime() - i * 86400000);
    const y = target.getUTCFullYear();
    const m = target.getUTCMonth();
    const d = target.getUTCDate();
    const ini = Date.UTC(y, m, d, 0, 0, 0);
    const fin = ini + 86400000;
    const fd = new Date(ini).toISOString().slice(0, 10);

    const mags: number[] = [];
    features.forEach((f) => {
      const t = safeNumber(f?.properties?.time, 0);
      const mag = safeNullableNumber(f?.properties?.mag);
      if (t >= ini && t < fin && mag !== null && mag >= OMNIKERNEL_CONFIG.MAG_MIN_BVALUE) {
        mags.push(mag);
      }
    });

    const n = mags.length;
    let b = 1.0;
    if (n >= OMNIKERNEL_CONFIG.MIN_EVENTOS_BVALUE) {
      const mean = mags.reduce((a, x) => a + x, 0) / n;
      const den = mean - (OMNIKERNEL_CONFIG.MAG_MIN_BVALUE - 0.05);
      b = den > 0 ? Math.max(0.2, Math.min(2.5, Math.LOG10E / den)) : 1.0;
    }

    const H = Math.min(1.0, Math.max(0.05, b));
    const vft = Number(
      (1.0 / (1.0 + Math.exp(-0.8 * ((0.15 * 1.3) / (H + OMNIKERNEL_CONFIG.EPSILON) - 3.0)))).toFixed(4)
    );
    const ICG =
      b < OMNIKERNEL_CONFIG.BVALUE_CRITICO
        ? Number(Math.min(1.0, b / OMNIKERNEL_CONFIG.BVALUE_CRITICO).toFixed(4))
        : 1.0;

    serie.push({ date: fd, vft, b: Number(b.toFixed(4)), ICG, n });
  }

  return serie;
}

export function clasificarZonasTcds(features: any[], G: number, A: number): FocalZoneItem[] {
  if (!features || features.length === 0) return [];
  const celdas = new Map<
    string,
    { lc: number; oc: number; mags: number[]; places: string[]; deps: number[]; latestMs: number }
  >();

  features.forEach((f) => {
    const p = f?.properties || {};
    const c = f?.geometry?.coordinates;
    const mag = safeNullableNumber(p.mag);
    if (mag === null || !Array.isArray(c) || c.length < 2) return;

    const lat = Number(c[1]);
    const lon = Number(c[0]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;

    const timeMs = safeNumber(p.time, 0);
    const lc = Math.round(lat / 5) * 5;
    const oc = Math.round(lon / 5) * 5;
    const k = `${lc},${oc}`;
    let cell = celdas.get(k);
    if (!cell) {
      cell = { lc, oc, mags: [], places: [], deps: [], latestMs: timeMs };
      celdas.set(k, cell);
    } else if (timeMs > cell.latestMs) {
      cell.latestMs = timeMs;
    }
    cell.mags.push(mag);
    if (p.place) cell.places.push(String(p.place));
    cell.deps.push(c.length > 2 ? Math.max(0, safeNumber(c[2], 0)) : 0);
  });

  const zonas: FocalZoneItem[] = [];
  celdas.forEach((d) => {
    const n = d.mags.length;
    if (n < 1) return;
    const mp = d.mags.reduce((a, b) => a + b, 0) / n;
    let bl = 1.0;
    if (n >= 5) {
      const den = mp - (OMNIKERNEL_CONFIG.MAG_MIN_ALERTAS - 0.05);
      bl = den > 0 ? Math.max(0.2, Math.min(2.5, Math.LOG10E / den)) : 1.0;
    }
    const Hl = Math.min(1.0, Math.max(0.05, bl));
    const psi = Number(((G * (1.0 + A)) / (Hl + OMNIKERNEL_CONFIG.EPSILON)).toFixed(3));
    const score = Number(Math.min(10.0, psi * 1.2).toFixed(1));

    let state = "NORMAL";
    if (psi >= OMNIKERNEL_CONFIG.PSI_NUCLEACION) state = "NUCLEACIÓN";
    else if (psi >= OMNIKERNEL_CONFIG.PSI_DISIPACION) state = "DISIPACIÓN";

    const rawName = d.places.length > 0 ? d.places[d.places.length - 1] : "";
    const parts = rawName.split(/\s+of\s+/i);
    const nom = rawName ? (parts[parts.length - 1] || rawName).trim() : `Zona ${d.lc},${d.oc}`;
    const dist = haversineKm(
      d.lc,
      d.oc,
      OMNIKERNEL_CONFIG.ZONA_FOCAL_LAT,
      OMNIKERNEL_CONFIG.ZONA_FOCAL_LON
    );

    zonas.push({
      name: nom.slice(0, 60),
      state,
      score,
      psi,
      mag: Number(Math.max(...d.mags).toFixed(1)),
      count: n,
      lat: d.lc,
      lon: d.oc,
      dist_km: Math.round(dist),
      focal: dist <= OMNIKERNEL_CONFIG.ZONA_FOCAL_RADIO_KM,
      latest_timestamp_utc: d.latestMs > 0 ? new Date(d.latestMs).toISOString() : undefined,
    });
  });

  zonas.sort((a, b) => Number(b.focal) - Number(a.focal) || b.score - a.score);
  return zonas;
}

const extractRegionName = (place: string | null | undefined): string => {
  if (!place) return "Zona Oceánica Remota";
  const parts = place.split(/\s+of\s+/i);
  const rawName = parts.length > 1 ? parts[parts.length - 1] : place;
  return rawName.trim() || place.trim();
};

export function transformUsgsFeaturesToRegions(
  features: any[],
  G_ext: number,
  A_vec: number
): Region[] {
  const byRegion = new Map<
    string,
    {
      nombre: string;
      eventos: EventoHistorico[];
      lat: number;
      lng: number;
      magMax: number;
      depthSum: number;
      maxSig: number;
      hasTsunami: boolean;
      alertLevel: string | null;
      latestTime: number;
    }
  >();

  features.forEach((f) => {
    const props = f?.properties || {};
    const coords = f?.geometry?.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) return;

    const lng = Number(coords[0]);
    const lat = Number(coords[1]);
    const depth = Math.max(0, Number(coords[2] ?? 10));
    const mag = Number(props.mag ?? 0);
    const timeMs = Number(props.time ?? Date.now());
    if (Number.isNaN(lat) || Number.isNaN(lng) || Number.isNaN(mag)) return;

    const regionName = extractRegionName(props.place);
    const evento: EventoHistorico = {
      id: f.id,
      timestamp: new Date(timeMs).toISOString(),
      magnitud: Number(mag.toFixed(1)),
      profundidad: Number(depth.toFixed(1)),
      titulo: props.title,
      url: props.url,
    };

    const existing = byRegion.get(regionName);
    if (!existing) {
      byRegion.set(regionName, {
        nombre: regionName,
        eventos: [evento],
        lat,
        lng,
        magMax: mag,
        depthSum: depth,
        maxSig: Number(props.sig ?? 0),
        hasTsunami: Number(props.tsunami ?? 0) === 1,
        alertLevel: props.alert || null,
        latestTime: timeMs,
      });
    } else {
      existing.eventos.push(evento);
      existing.depthSum += depth;
      existing.maxSig = Math.max(existing.maxSig, Number(props.sig ?? 0));
      existing.hasTsunami = existing.hasTsunami || Number(props.tsunami ?? 0) === 1;
      if (props.alert === "red" || (props.alert === "orange" && existing.alertLevel !== "red")) {
        existing.alertLevel = props.alert;
      } else if (!existing.alertLevel && props.alert) {
        existing.alertLevel = props.alert;
      }
      if (mag > existing.magMax || (mag === existing.magMax && timeMs > existing.latestTime)) {
        existing.magMax = mag;
        existing.lat = lat;
        existing.lng = lng;
        existing.latestTime = timeMs;
      }
    }
  });

  const regions: Region[] = Array.from(byRegion.values()).map((r) => {
    const nEventos = r.eventos.length;
    const avgDepth = Number((r.depthSum / nEventos).toFixed(1));
    const sortedHist = r.eventos
      .slice()
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    // GeoSigma TCDS score (1-10)
    const shallowBonus = avgDepth < 15 && r.magMax >= 4.5 ? 1.2 : avgDepth < 35 ? 0.5 : 0;
    const swarmBonus = Math.min(1.5, Math.log10(nEventos + 1) * 0.9);
    const tsunamiBonus = r.hasTsunami ? 1.5 : 0;
    const rawScore = r.magMax * 1.15 + shallowBonus + swarmBonus + tsunamiBonus;
    const scoreTcds = Number(Math.min(10, Math.max(1, rawScore)).toFixed(1));

    // OmniKernel regional Psi & b_local
    const mags = r.eventos.map((e) => e.magnitud);
    const mp = mags.reduce((a, b) => a + b, 0) / mags.length;
    let bLocal = 1.0;
    if (nEventos >= 5) {
      const den = mp - (OMNIKERNEL_CONFIG.MAG_MIN_ALERTAS - 0.05);
      bLocal = den > 0 ? Math.max(0.2, Math.min(2.5, Math.LOG10E / den)) : 1.0;
    }
    const Hl = Math.min(1.0, Math.max(0.05, bLocal));
    const psiLocal = Number(((G_ext * (1.0 + A_vec)) / (Hl + OMNIKERNEL_CONFIG.EPSILON)).toFixed(3));
    const tcds_state: Region["tcds_state"] =
      psiLocal >= OMNIKERNEL_CONFIG.PSI_NUCLEACION
        ? "NUCLEACIÓN"
        : psiLocal >= OMNIKERNEL_CONFIG.PSI_DISIPACION
        ? "DISIPACIÓN"
        : "NORMAL";

    let estado: Region["estado"] = "Normal";
    if (
      r.magMax >= 6.0 ||
      scoreTcds >= 8.0 ||
      r.alertLevel === "red" ||
      r.alertLevel === "orange" ||
      r.hasTsunami ||
      (r.magMax >= 5.0 && avgDepth < 10)
    ) {
      estado = "Crítico";
    } else if (
      r.magMax >= 4.5 ||
      scoreTcds >= 5.5 ||
      r.alertLevel === "yellow" ||
      nEventos >= 10
    ) {
      estado = "En Observación";
    }

    const distKm = Math.round(
      haversineKm(r.lat, r.lng, OMNIKERNEL_CONFIG.ZONA_FOCAL_LAT, OMNIKERNEL_CONFIG.ZONA_FOCAL_LON)
    );

    return {
      nombre: r.nombre,
      estado,
      tcds_state,
      score_tcds: scoreTcds,
      psi: psiLocal,
      b_local: Number(bLocal.toFixed(3)),
      mag_max: Number(r.magMax.toFixed(1)),
      profundidad_media_km: avgDepth,
      n_eventos: nEventos,
      lat: r.lat,
      lng: r.lng,
      dist_km: distKm,
      focal: distKm <= OMNIKERNEL_CONFIG.ZONA_FOCAL_RADIO_KM,
      latest_timestamp_utc: sortedHist[0]?.timestamp,
      historial: sortedHist,
    };
  });

  regions.sort((a, b) => a.score_tcds - b.score_tcds);
  return regions;
}

async function fetchUsgsFdsn(days: number, magMin: number): Promise<any[]> {
  const now = new Date();
  const start = new Date(now.getTime() - days * 86400000);
  const fmt = (d: Date) => d.toISOString().slice(0, 19);
  const url =
    `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson` +
    `&starttime=${fmt(start)}&endtime=${fmt(now)}&minmagnitude=${magMin}&orderby=time&limit=4000`;

  const json = await fetchJsonWithTimeout(url, OMNIKERNEL_CONFIG.TIMEOUT_MS);
  return Array.isArray(json?.features) ? json.features : [];
}

export async function fetchOmniKernelLive(): Promise<TectonicData> {
  const now = new Date();
  const [dayFeed, weekFeed, fdsnBval, fdsnAlertas, gext, configHash, sessionHash] =
    await Promise.all([
      fetchJsonWithTimeout(USGS_DAY_URL, 10000),
      fetchJsonWithTimeout(USGS_WEEK_25_URL, 10000),
      fetchUsgsFdsn(OMNIKERNEL_CONFIG.USGS_DIAS_BVALUE, OMNIKERNEL_CONFIG.MAG_MIN_BVALUE),
      fetchUsgsFdsn(OMNIKERNEL_CONFIG.USGS_DIAS_ALERTAS, OMNIKERNEL_CONFIG.MAG_MIN_ALERTAS),
      fetchGext(),
      getConfigHash(),
      sha256Hex(`${now.toISOString()}_GeoSigma_TCDS_Unified`),
    ]);

  // Consolidar mapa interactivo con feeds USGS en vivo (24h completo + 7 días >=2.5)
  const mapFeatureMap = new Map<string, any>();
  let latestGenerated = 0;
  let feedSuccess = false;

  [dayFeed, weekFeed].forEach((feed) => {
    if (feed) {
      feedSuccess = true;
      const gen = Number(feed?.metadata?.generated || 0);
      if (gen > latestGenerated) latestGenerated = gen;
      const feats = Array.isArray(feed?.features) ? feed.features : [];
      feats.forEach((f: any) => {
        if (f?.id && !mapFeatureMap.has(f.id)) {
          mapFeatureMap.set(f.id, f);
        }
      });
    }
  });

  if (!feedSuccess && fdsnBval.length === 0 && fdsnAlertas.length === 0) {
    throw new Error("No se pudo conectar con USGS");
  }

  const mapFeatures =
    mapFeatureMap.size > 0 ? Array.from(mapFeatureMap.values()) : fdsnBval.slice(0, 600);
  const bvalFeatures = fdsnBval.length > 0 ? fdsnBval : mapFeatures;
  const alertFeatures =
    fdsnAlertas.length > 0
      ? fdsnAlertas
      : mapFeatures.filter((f) => safeNumber(f?.properties?.mag, 0) >= OMNIKERNEL_CONFIG.MAG_MIN_ALERTAS);

  const avec = calcAvec(now);
  const hmag = calcHmag(bvalFeatures);
  const psiResult = calcPsi(gext.G_ext, avec.A_vec, hmag.H_mag);
  const evetoResult = calcEveto(psiResult.vft, hmag.b_value, hmag.n, avec.es_syzygy);
  const topZonasTcds = clasificarZonasTcds(alertFeatures, gext.G_ext, avec.A_vec);
  const serie7d = calcSerie7d(bvalFeatures);

  const regions = transformUsgsFeaturesToRegions(mapFeatures, gext.G_ext, avec.A_vec);
  const criticalCount = regions.filter((z) => z.estado === "Crítico").length;
  const watchCount = regions.filter((z) => z.estado === "En Observación").length;

  // Focal detections from both regional clusters and OmniKernel M>=4.5 grid
  const focalFromTcds = topZonasTcds.filter((z) => z.focal);
  const focalFromRegions: FocalZoneItem[] = regions
    .filter((z) => z.focal)
    .sort((a, b) => b.mag_max - a.mag_max)
    .map((z) => ({
      name: z.nombre,
      state: z.tcds_state || z.estado,
      score: z.score_tcds,
      psi: z.psi ?? 0,
      mag: z.mag_max,
      count: z.n_eventos,
      lat: z.lat,
      lon: z.lng,
      dist_km: z.dist_km ?? 0,
      focal: true,
    }));

  const focalMap = new Map<string, FocalZoneItem>();
  [...focalFromTcds, ...focalFromRegions].forEach((fz) => {
    if (!focalMap.has(fz.name)) focalMap.set(fz.name, fz);
  });

  const estadoGlobal =
    psiResult.estado === "CRÍTICO" || criticalCount > 0
      ? "CRÍTICO"
      : psiResult.estado === "WATCH" || watchCount > 0
      ? "EN OBSERVACIÓN"
      : "OPERACIONAL";

  return {
    estado_global: estadoGlobal,
    timestamp_utc: new Date(latestGenerated || now.getTime()).toISOString(),
    fuente: `OmniKernel Live (${gext.fuente} + USGS)`,
    metricas: {
      vft: psiResult.vft,
      b_value: hmag.b_value,
    },
    mapa_global: regions,
    omnikernel: {
      source_mode: "live",
      source_label: "motor_en_vivo",
      estado_tcds: psiResult.estado,
      nivel: psiResult.nivel,
      vft: psiResult.vft,
      psi: psiResult.psi,
      b_value: hmag.b_value,
      gext,
      avec,
      hmag,
      eveto: evetoResult,
      serie_7d: serie7d,
      focal_zonas: Array.from(focalMap.values()),
      top_zonas_tcds: topZonasTcds.slice(0, OMNIKERNEL_CONFIG.TOP_ZONAS),
      session_id: sessionHash.slice(0, 12),
      config_hash: configHash,
    },
  };
}

export async function fetchOmniKernelFirebase(): Promise<TectonicData> {
  const now = new Date();
  const [raw, configHash, sessionHash] = await Promise.all([
    fetchJsonWithTimeout(OMNIKERNEL_CONFIG.FIREBASE_URL, 10000),
    getConfigHash(),
    sha256Hex(`${now.toISOString()}_GeoSigma_TCDS_Unified`),
  ]);

  if (!raw || typeof raw !== "object") {
    throw new Error("No se pudo obtener datos del backend Firebase remoto");
  }

  const metricas = raw.metricas || {};
  const ev = raw.eveto || {};
  const mapaRaw = Array.isArray(raw.mapa_global) ? raw.mapa_global : [];
  const focalRaw = Array.isArray(raw.zona_focal_tcds?.zonas_detectadas)
    ? raw.zona_focal_tcds.zonas_detectadas
    : [];

  const estadoRaw = String(raw.estado_global || "OPERACIONAL");
  const upper = estadoRaw.toUpperCase();
  const estadoTcds: "OPERACIONAL" | "WATCH" | "CRÍTICO" = upper.includes("CRIT")
    ? "CRÍTICO"
    : upper.includes("WATCH") || upper.includes("OBSERV")
    ? "WATCH"
    : "OPERACIONAL";
  const nivel: 1 | 2 | 3 = estadoTcds === "CRÍTICO" ? 3 : estadoTcds === "WATCH" ? 2 : 1;

  const vft = safeNumber(metricas.vft, 0);
  const bValue = safeNumber(metricas.b_value, 1.0);
  const gextVal = safeNumber(metricas.g_ext, 0);
  const avecVal = safeNumber(metricas.a_vec, 0);
  const psiVal = safeNumber(metricas.psi, 0);

  const regions: Region[] = mapaRaw.map((z: any) => {
    const rawState = String(z.estado || z.state || "NORMAL").toUpperCase();
    const score = safeNumber(z.score_tcds ?? z.score, 1.0);
    const mag = safeNumber(z.mag_max ?? z.mag, 0);
    const estado: Region["estado"] =
      rawState.includes("CRIT") || rawState.includes("NUCLEA") || mag >= 6.0 || score >= 8.0
        ? "Crítico"
        : rawState.includes("WATCH") || rawState.includes("DISIP") || rawState.includes("OBSERV") || score >= 5.5
        ? "En Observación"
        : "Normal";
    const tcds_state: Region["tcds_state"] = rawState.includes("NUCLEA")
      ? "NUCLEACIÓN"
      : rawState.includes("DISIP")
      ? "DISIPACIÓN"
      : "NORMAL";
    const lat = safeNullableNumber(z.lat);
    const lng = safeNullableNumber(z.lon ?? z.lng);

    return {
      nombre: String(z.nombre || z.name || "Zona"),
      estado,
      tcds_state,
      score_tcds: Number(score.toFixed(1)),
      psi: safeNumber(z.psi, 0),
      mag_max: Number(mag.toFixed(1)),
      profundidad_media_km: safeNumber(z.profundidad_media_km ?? z.depth, 10),
      n_eventos: Math.max(1, Math.round(safeNumber(z.eventos ?? z.n_eventos ?? z.count, 1))),
      lat: lat ?? undefined,
      lng: lng ?? undefined,
      focal: Boolean(z.focal),
      dist_km: safeNumber(z.dist_km, 0),
    };
  });

  regions.sort((a, b) => a.score_tcds - b.score_tcds);

  const topZonasTcds: FocalZoneItem[] = mapaRaw.map((z: any) => ({
    name: String(z.nombre || z.name || "Zona"),
    state: String(z.estado || z.state || "NORMAL"),
    score: safeNumber(z.score_tcds ?? z.score, 0),
    psi: safeNumber(z.psi, 0),
    mag: safeNumber(z.mag_max ?? z.mag, 0),
    count: Math.round(safeNumber(z.eventos ?? z.count, 0)),
    lat: safeNullableNumber(z.lat) ?? undefined,
    lon: safeNullableNumber(z.lon ?? z.lng) ?? undefined,
    dist_km: safeNumber(z.dist_km, 0),
    focal: Boolean(z.focal),
  }));

  const focalZonas: FocalZoneItem[] = focalRaw.map((z: any) => ({
    name: String(z.nombre || z.name || "Zona focal"),
    state: String(z.estado || z.state || "WATCH"),
    score: safeNumber(z.score_tcds ?? z.score, 0),
    psi: safeNumber(z.psi, 0),
    mag: safeNumber(z.mag_max ?? z.mag, 0),
    count: Math.round(safeNumber(z.eventos ?? z.count, 0)),
    dist_km: safeNumber(z.dist_km, 0),
    focal: true,
  }));

  const serieRaw = Array.isArray(raw.serie_7d) ? raw.serie_7d : [];
  let serie7d: Serie7dPoint[] = serieRaw.map((s: any) => ({
    date: String(s.fecha || s.date || ""),
    vft: safeNumber(s.vft, 0),
    b: safeNumber(s.b_value ?? s.b, 1.0),
    ICG: safeNumber(s.icg ?? s.ICG, 1.0),
    n: Math.round(safeNumber(s.n_eventos ?? s.n, 0)),
  }));

  if (serie7d.length === 0) {
    serie7d = Array.from({ length: 7 }, (_, idx) => {
      const d = new Date(now.getTime() - (6 - idx) * 86400000);
      return {
        date: d.toISOString().slice(0, 10),
        vft,
        b: bValue,
        ICG: 1.0,
        n: 0,
      };
    });
  }

  return {
    estado_global:
      estadoTcds === "CRÍTICO"
        ? "CRÍTICO"
        : estadoTcds === "WATCH"
        ? "EN OBSERVACIÓN"
        : "OPERACIONAL",
    timestamp_utc: String(raw.timestamp_utc || now.toISOString()),
    fuente: "Firebase Remoto (OmniKernel RTDB)",
    metricas: {
      vft,
      b_value: bValue,
    },
    mapa_global: regions,
    omnikernel: {
      source_mode: "firebase",
      source_label: "firebase_remoto",
      estado_tcds: estadoTcds,
      nivel,
      vft,
      psi: psiVal,
      b_value: bValue,
      gext: {
        G_ext: gextVal,
        Kp: safeNullableNumber(raw.kp),
        Dst: safeNullableNumber(raw.dst),
        P_sw: safeNullableNumber(raw.p_sw),
        fuente: "Firebase",
      },
      avec: {
        A_vec: avecVal,
        fase_deg: safeNumber(metricas.fase_deg, 0),
        es_syzygy: Boolean(metricas.syzygy),
        sf: 0,
        sd: safeNumber(metricas.dist_lunar, 0),
        ss: safeNumber(metricas.factor_solar, 0),
      },
      hmag: {
        b_value: bValue,
        H_mag: safeNumber(metricas.h_mag, 0.5),
        ICG: safeNumber(metricas.icg, 1.0),
        n: Math.round(safeNumber(metricas.n_eventos, 0)),
        conf: "remota",
      },
      eveto: {
        ok: Boolean(ev.veredicto_aprobado),
        dH: safeNumber(ev.delta_h, 0),
        H: safeNumber(ev.h_actual, 0),
        pen: Array.isArray(ev.penalizaciones) ? ev.penalizaciones : [],
        bon: Array.isArray(ev.bonificaciones) ? ev.bonificaciones : [],
      },
      serie_7d: serie7d,
      focal_zonas: focalZonas.length > 0 ? focalZonas : topZonasTcds.filter((z) => z.focal),
      top_zonas_tcds: topZonasTcds,
      session_id: sessionHash.slice(0, 12),
      config_hash: configHash,
    },
  };
}
