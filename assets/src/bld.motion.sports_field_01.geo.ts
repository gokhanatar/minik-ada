import { defineRecipe, type BuildCtx, type Mesh, type Vec3 } from "../../packages/geo/src/index";
import {
  BLD_PARAMS,
  Y0,
  ball,
  barrelRoof,
  box,
  cyl,
  finish,
  lv,
  pt,
  rod,
  yardSlab,
  LOTS,
  type C,
  type Part,
  type Pt,
} from "./bld._parts";

const ID = "bld.motion.sports_field_01";

/** YÃ¼rÃ¼nen zemin Ã§izgisi: 6 cm kalÄ±n ÅŸerit, yarÄ±sÄ± avluya gÃ¶mÃ¼lÃ¼ (Ã¼stÃ¼nde yÃ¼rÃ¼nÃ¼r). */
function line(g: BuildCtx, sx: number, sz: number, c: C, x: number, z: number): Mesh {
  return g.stand(g.paint(g.roundedBox([sx, 0.06, sz], g.P1 / 2 + 0.02), c), [x, Y0 - 0.03, z]);
}

/** Saha Ã§izgileri: kenar, orta Ã§izgi, orta yuvarlak; isteÄŸe baÄŸlÄ± ceza sahalarÄ±. */
function pitchLines(g: BuildCtx, cx: number, cz: number, hx: number, hz: number, c: C, boxes: boolean): Mesh {
  const w = 0.08;
  const pen = (s: number) => {
    const x = cx + s * (hx - 0.3);
    return g.merge(line(g, 0.6, w, c, x, cz - 0.55), line(g, 0.6, w, c, x, cz + 0.55), line(g, w, 1.18, c, cx + s * (hx - 0.6), cz));
  };
  return g.merge(
    line(g, 2 * hx + w, w, c, cx, cz - hz),
    line(g, 2 * hx + w, w, c, cx, cz + hz),
    line(g, w, 2 * hz, c, cx - hx, cz),
    line(g, w, 2 * hz, c, cx + hx, cz),
    line(g, w, 2 * hz, c, cx, cz),
    g.at(g.paint(g.torus(Math.min(0.5, hz * 0.5), 0.035), c), [cx, Y0, cz]),
    boxes && g.lod(0) && pen(-1),
    boxes && g.lod(0) && pen(1),
  );
}

/** Kale: iki direk, Ã¼st direk, arkaya eÄŸik file levhasÄ±. dir +1: aÄŸÄ±z +x'e bakar. */
function goal(g: BuildCtx, x: number, z: number, dir: number, half: number, depth: number, post: C, net: C): Mesh {
  const h = 1.05;
  const bx = x - dir * depth;
  const tilt = (Math.atan2(depth, h) * 180) / Math.PI;
  return g.merge(
    rod(g, [x, Y0, z - half], [x, Y0 + h, z - half], 0.05, post),
    rod(g, [x, Y0, z + half], [x, Y0 + h, z + half], 0.05, post),
    rod(g, [x, Y0 + h, z - half], [x, Y0 + h, z + half], 0.05, post),
    g.lod(1) && rod(g, [bx, Y0 + 0.02, z - half], [bx, Y0 + 0.02, z + half], 0.04, post),
    g.at(g.paint(g.roundedBox([0.06, Math.hypot(depth, h), 2 * half - 0.06], g.P1 / 2 + 0.02), net), [x - (dir * depth) / 2, Y0 + h / 2 + 0.02, z], [0, 0, -dir * tilt]),
  );
}

/** BasamaklÄ± tribÃ¼n: her sÄ±ra bir basamak, Ã¼stÃ¼nde renkli oturak ÅŸeridi; Ã¶n yÃ¼z +z. */
function bleacher(g: BuildCtx, w: number, rows: number, x: number, zFront: number, step: C, seat: C, y0 = Y0, deep = 0.38): Mesh {
  const parts: Mesh[] = [];
  for (let i = 0; i < rows; i++) {
    const z = zFront - deep / 2 - deep * i;
    parts.push(box(g, [w, 0.35 * (i + 1), deep], step, [x, y0, z], g.P2));
    parts.push(box(g, [w - 0.14, 0.06, deep * 0.62], seat, [x, y0 + 0.35 * (i + 1) - 0.01, z + 0.03], g.P1 / 2 + 0.02));
  }
  return g.merge(...parts);
}

/** AydÄ±nlatma direÄŸi: kalÄ±n direk, sahaya eÄŸik Ä±ÅŸÄ±k paneli. Taban pos.y'de. */
function floodlight(g: BuildCtx, h: number, pole: C, frame: C, glow: C, pos: Vec3, id: string): Mesh {
  const [x, y, z] = pos;
  const top = y + h;
  return g.markLight(
    g.merge(
      cyl(g, 0.08, 0.11, h, pole, pos, undefined, g.P1),
      box(g, [0.85, 0.6, 0.16], frame, [x, top - 0.1, z], g.P1, [-18, 0, 0]),
      box(g, [0.7, 0.44, 0.08], glow, [x, top - 0.04, z + 0.1], g.P1, [-18, 0, 0]),
    ),
    id,
    [x, top + 0.2, z + 0.25],
  );
}

/** Skor tabelasÄ±: iki ayak, pano, iki rakam kutusu. pos taban orta. */
function scoreboard(g: BuildCtx, w: number, legH: number, frame: C, board: C, digit: C, dot: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  const by = y + legH;
  return g.merge(
    legH > 0.05 && box(g, [0.12, legH + 0.05, 0.12], frame, [x - w * 0.35, y, z], g.P1),
    legH > 0.05 && box(g, [0.12, legH + 0.05, 0.12], frame, [x + w * 0.35, y, z], g.P1),
    box(g, [w, 0.82, 0.18], board, [x, by, z], g.P2),
    box(g, [w * 0.3, 0.46, 0.08], digit, [x - w * 0.24, by + 0.18, z + 0.1], g.P1),
    box(g, [w * 0.3, 0.46, 0.08], digit, [x + w * 0.24, by + 0.18, z + 0.1], g.P1),
    g.lod(1) && ball(g, 0.05, dot, [x, by + 0.5, z + 0.1]),
    g.lod(1) && ball(g, 0.05, dot, [x, by + 0.32, z + 0.1]),
  );
}

/** Bayrak direÄŸi: ince direk, dikdÃ¶rtgen kaÄŸÄ±t bayrak (+x'e dalgalanÄ±r). Taban pos.y'de. */
function pennant(g: BuildCtx, h: number, pole: C, cloth: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  return g.merge(
    rod(g, [x, y, z], [x, y + h, z], 0.04, pole),
    box(g, [0.5, 0.32, 0.06], cloth, [x + 0.28, y + h - 0.36, z], g.P1 / 2 + 0.02, [0, 0, -4]),
  );
}

/** Antrenman konisi. */
function cone(g: BuildCtx, c: C, pos: Vec3): Mesh {
  return cyl(g, 0.04, 0.14, 0.3, c, pos, undefined, g.P1);
}

/** Engel (koÅŸu pisti): iki ayak + Ã§izgili Ã¼st tahta, x boyunca. */
function hurdle(g: BuildCtx, frame: C, bar: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  return g.merge(
    box(g, [0.08, 0.6, 0.08], frame, [x - 0.3, y, z], g.P1),
    box(g, [0.08, 0.6, 0.08], frame, [x + 0.3, y, z], g.P1),
    box(g, [0.72, 0.14, 0.07], bar, [x, y + 0.52, z], g.P1),
    box(g, [0.14, 0.06, 0.34], frame, [x - 0.3, y, z], g.P1),
    box(g, [0.14, 0.06, 0.34], frame, [x + 0.3, y, z], g.P1),
  );
}

// Spor SahasÄ± (docs/11 Â§3.7): L1 Ã§im saha, tek kale -> L2 Ã§izgili saha, iki kale, tribÃ¼n bankÄ± ->
// L3 aydÄ±nlatma direkleri, skor tabelasÄ± -> L4 A koÅŸu pisti, Ã§atÄ±lÄ± tribÃ¼n / B trambolinli, denge
// aletli aÃ§Ä±k salon -> L5 mini stadyum: yÃ¼kselen tribÃ¼n ya da salon, bayrak direkleri.
export default defineRecipe({
  id: ID,
  kitVer: 1,
  sizeClass: "building",
  interactive: true,
  tags: ["building", "motion", "sports_field"],
  params: BLD_PARAMS,
  build(g, p) {
    const { L, S } = lv(p);
    const turf = g.color("grass", 2);
    const turfDk = g.color("grass", 3);
    const chalk = g.color("pebble", 1);
    const net = g.color("pebble", 1);
    const steel = g.color("pebble", 3);
    const red = g.color("coral", 2);
    const redDk = g.color("coral", 3);
    const redLt = g.color("coral", 1);
    const seat = g.color("sky", 2);
    const seatDk = g.color("sky", 3);
    const fine = g.lod(1);
    const parts: Part[] = [];
    const pts: Pt[] = [];
    const deco: Part[] = [];

    // saha Ã¶lÃ§Ã¼sÃ¼ seviyeye gÃ¶re: pist ya da salon geldiÄŸinde saha kÃ¼Ã§Ã¼lÃ¼r
    const track = S === 1;
    const hall = S === 2;
    const cx = hall ? -1.15 : 0;
    const hx = hall ? 1.35 : track ? 2.15 : 2.4;
    const cz = track ? 0.4 : 0.3;
    const hz = track ? 0.95 : 1.25;
    const gw = track ? 0.65 : 0.8;
    const gd = track || hall ? 0.35 : 0.5;

    if (L >= 2) {
      // biÃ§ilmiÅŸ Ã§im ÅŸeritleri (L2 "Ã§izgili saha")
      const n = 6;
      const sw = (2 * hx) / n;
      for (let i = 0; i < n; i += 2) deco.push(g.stand(g.paint(g.roundedBox([sw, 0.06, 2 * hz - 0.1], g.P1 / 2 + 0.02), turfDk), [cx - hx + sw * (i + 0.5), Y0 - 0.035, cz]));
    }
    deco.push(L === 1 ? g.merge(line(g, 0.08, 2 * hz, chalk, cx, cz), g.at(g.paint(g.torus(0.5, 0.035), chalk), [cx, Y0, cz])) : pitchLines(g, cx, cz, hx, hz, chalk, L >= 3));

    // kaleler: L1 tek kale
    parts.push(goal(g, cx - hx, cz, 1, gw, gd, chalk, net));
    if (L >= 2) parts.push(goal(g, cx + hx, cz, -1, gw, gd, chalk, net));
    parts.push(ball(g, 0.13, chalk, [cx - hx + 0.9, Y0 + 0.13, cz + 0.35]));
    pts.push(pt("work_1", "work", [cx - hx + 0.35, Y0, cz], 90), pt("work_2", "work", [cx - hx + 1.3, Y0, cz], 270));

    if (L === 1) {
      // antrenman kÃ¶ÅŸesi: koniler, top sandÄ±ÄŸÄ±, su ÅŸiÅŸesi
      parts.push(
        cone(g, red, [0.9, Y0, -0.5]),
        cone(g, red, [1.5, Y0, -0.5]),
        cone(g, red, [2.1, Y0, -0.5]),
        box(g, [0.7, 0.42, 0.45], redDk, [1.9, Y0, -1.55], g.P2),
        fine && ball(g, 0.13, seat, [1.75, Y0 + 0.52, -1.55]),
        fine && ball(g, 0.13, chalk, [2.05, Y0 + 0.52, -1.5]),
        box(g, [0.9, 0.08, 0.36], redLt, [0.6, Y0 + 0.27, -1.6], g.P1),
        box(g, [0.1, 0.28, 0.3], steel, [0.25, Y0, -1.6], g.P1),
        box(g, [0.1, 0.28, 0.3], steel, [0.95, Y0, -1.6], g.P1),
      );
    }

    // tribÃ¼n: L2-L3 iki sÄ±ralÄ± bank; A'da Ã§atÄ±lÄ± Ã¼Ã§ sÄ±ra, B'de bank kalÄ±r
    if (L >= 2 && !track) {
      parts.push(bleacher(g, 3.2, 2, -0.2, -1.2, red, seat));
      pts.push(pt("sit_1", "sit", [-0.8, Y0 + 0.41, -1.36], 0), pt("sit_2", "sit", [0.4, Y0 + 0.41, -1.36], 0));
    }
    if (L >= 3) {
      const glow = g.emit("cool");
      const fh = L >= 5 ? 6.0 : 4.6;
      parts.push(
        floodlight(g, fh, steel, net, glow, [-2.45, Y0, -1.72], "flood_l"),
        floodlight(g, fh, steel, net, glow, [2.45, Y0, -1.72], "flood_r"),
      );
      pts.push(hall ? pt("look_1", "look", [0.35, Y0, 1.55], 90) : pt("look_1", "look", [1.55, Y0, 1.2], 180));
    }
    // tabela bankÄ±n arka sÄ±rasÄ±na oturur (arsa arkasÄ±nda yer yok)
    if (L === 3 || (hall && L < 5)) parts.push(scoreboard(g, 1.6, 1.5, steel, redDk, seat, chalk, [-0.2, Y0 + 0.7, -1.8]));

    if (track) {
      // koÅŸu pisti: Ã¶n dÃ¼zlÃ¼k + iki yan kol, kulvar Ã§izgileri; Ã§atÄ±lÄ± tribÃ¼n, engeller
      deco.push(
        line(g, 5.86, 0.44, redDk, 0, 1.7),
        line(g, 0.42, 2.6, redDk, -2.72, 0.15),
        line(g, 0.42, 2.6, redDk, 2.72, 0.15),
        g.lod(0) && line(g, 5.4, 0.06, chalk, 0, 1.7),
        g.lod(0) && line(g, 0.06, 2.2, chalk, -2.72, 0.35),
        g.lod(0) && line(g, 0.06, 2.2, chalk, 2.72, 0.35),
        line(g, 0.08, 0.44, chalk, -1.6, 1.7),
      );
      const up = L >= 5 ? 1.5 : 0;
      const wallH = 2.6 + up;
      parts.push(
        bleacher(g, 4.0, 3, 0, -0.72, red, seat),
        box(g, [4.3, wallH, 0.14], redDk, [0, Y0, -1.9], g.P2),
        box(g, [4.5, 0.16, 1.36], redLt, [0, Y0 + wallH - 0.1, -1.3], g.P1, [-6, 0, 0]),
        box(g, [0.14, wallH - 0.2, 0.14], steel, [-2.12, Y0, -0.72], g.P1),
        box(g, [0.14, wallH - 0.2, 0.14], steel, [2.12, Y0, -0.72], g.P1),
        scoreboard(g, 1.5, 0, steel, redDk, seat, chalk, [0, Y0 + wallH + 0.04, -1.5]),
        hurdle(g, steel, red, [1.0, Y0, 1.7]),
        L < 5 && fine && hurdle(g, steel, red, [2.1, Y0, 1.7]),
      );
      if (L >= 5) {
        // Ã¼st kat: arkada ikinci tribÃ¼n bloÄŸu, Ã§atÄ±da bayraklar
        parts.push(
          bleacher(g, 3.6, 2, 0, -1.14, redDk, seatDk, Y0 + 1.05, 0.36),
          ...[-1.9, -0.95, 0.95, 1.6].map((x, i) => pennant(g, 1.3, steel, i % 2 ? seat : red, [x, Y0 + wallH + 0.04, -1.85])),
        );
        pts.push(pt("sit_3", "sit", [-1.2, Y0 + 0.76, -1.07], 0), pt("resident_1", "resident", [-2.3, Y0, 1.42], 90));
      }
      pts.push(pt("sit_1", "sit", [-1.0, Y0 + 0.41, -0.88], 0), pt("sit_2", "sit", [0.9, Y0 + 0.41, -0.88], 0), pt("work_3", "work", [-2.0, Y0, 1.7], 90));
    }

    if (hall) {
      // aÃ§Ä±k salon: dÃ¶rt direkli tonoz Ã§atÄ±; altÄ±nda trambolin, denge aleti, minder
      const hx0 = 0.6, hx1 = 2.92, hz0 = -1.0, hz1 = 1.6;
      const hcx = (hx0 + hx1) / 2, hcz = (hz0 + hz1) / 2;
      const ph = L >= 5 ? 3.4 : 2.5;
      parts.push(
        ...[hx0 + 0.08, hx1 - 0.08].flatMap((x) => [hz0 + 0.08, hz1 - 0.08].map((z) => box(g, [0.16, ph, 0.16], chalk, [x, Y0, z], g.P1))),
        box(g, [hx1 - hx0, 0.16, 0.16], redDk, [hcx, Y0 + ph - 0.12, hz0 + 0.08], g.P1),
        box(g, [hx1 - hx0, 0.16, 0.16], redDk, [hcx, Y0 + ph - 0.12, hz1 - 0.08], g.P1),
        barrelRoof(g, hz1 - hz0 + 0.04, hx1 - hx0 - 0.04, red, [hcx, Y0 + ph, hcz], "z"),
        // trambolin: yay Ã§erÃ§evesi, mavi zÄ±plama bezi, kÄ±sa ayaklar
        cyl(g, 0.62, 0.62, 0.12, steel, [hcx, Y0 + 0.2, 0.75], undefined, g.P1),
        cyl(g, 0.5, 0.5, 0.06, seat, [hcx, Y0 + 0.28, 0.75], undefined, g.P1 / 2 + 0.02),
        ...[-0.42, 0.42].map((d) => box(g, [0.08, 0.22, 0.08], steel, [hcx + d, Y0, 0.75], g.P1)),
        // denge aleti
        box(g, [1.5, 0.12, 0.12], redLt, [hcx, Y0 + 0.62, -0.45], g.P1),
        box(g, [0.1, 0.62, 0.36], steel, [hcx - 0.55, Y0, -0.45], g.P1),
        box(g, [0.1, 0.62, 0.36], steel, [hcx + 0.55, Y0, -0.45], g.P1),
        // halka: Ã§atÄ±dan sarkan iki halat
        rod(g, [hx1 - 0.45, Y0 + ph - 0.1, 0.0], [hx1 - 0.45, Y0 + 1.5, 0.0], 0.03, steel),
        g.at(g.paint(g.torus(0.1, 0.035), seatDk), [hx1 - 0.45, Y0 + 1.42, 0.0], [90, 0, 0]),
      );
      deco.push(line(g, 1.2, 0.7, redLt, hcx, -0.45), line(g, 0.9, 0.6, seatDk, hx1 - 0.45, 0.0));
      pts.push(pt("work_3", "work", [hcx, Y0 + 0.34, 0.75], 0));
      if (L >= 5) {
        // salonun arkasÄ±na Ã§atÄ±lÄ± tribÃ¼n, Ã§atÄ± mahyasÄ±nda bayraklar
        parts.push(
          box(g, [3.4, 2.4, 0.14], redDk, [-0.95, Y0, -1.9], g.P2),
          box(g, [3.6, 0.16, 1.0], redLt, [-0.95, Y0 + 2.3, -1.45], g.P1, [-6, 0, 0]),
          scoreboard(g, 1.5, 0, steel, redDk, seat, chalk, [-0.95, Y0 + 2.44, -1.6]),
          ...[-0.9, 0, 0.9].map((dz, i) => pennant(g, 1.2, steel, i % 2 ? red : seat, [hcx - 0.25, Y0 + ph + 1.18, hcz + dz])),
        );
        pts.push(pt("sit_3", "sit", [-1.5, Y0 + 0.41, -1.36], 0), pt("resident_1", "resident", [-2.75, Y0, 1.6], 90));
      }
    }
    return finish(g, ID, p, g.merge(yardSlab(g, LOTS[ID], turf), ...deco), parts, pts);
  },
});
