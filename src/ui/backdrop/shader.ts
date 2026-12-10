// Shaders du fond de lieu (WebGL 2). Un seul triangle couvre la bande ; tout se calcule par pixel :
// profondeur estimée (bords et silhouettes noires devant, point de fuite et zones claires au fond), caméra avec
// parallaxe, vent, ondes des coups, lumières, brume, particules, puis l'encre posée sur la couleur de la table.

export const VERTEX = /* glsl */ `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`

export const FRAGMENT = /* glsl */ `#version 300 es
precision highp float;

uniform sampler2D u_img;
uniform vec2 u_res;          // taille du canevas (px de l'écran)
uniform vec4 u_frame;        // largeur de la surface, hauteur de la bande, hauteur de l'image (px logiques), largeur / hauteur de l'image
uniform vec2 u_fade;         // début et fin du fondu vers la table (px logiques depuis le haut)
uniform float u_imgTop;      // haut de l'image (px logiques) : descend seulement dans une fenêtre très haute
uniform float u_time;
uniform float u_pclock;      // horloge des particules (elle s'emballe quand le lieu est secoué)
uniform float u_zoom;
uniform vec2 u_vanish;
uniform vec3 u_cam;          // pan x, pan y, travelling
uniform vec4 u_grade;        // luminosité, brume d'arrivée, désaturation, rougeur
uniform float u_exposure;

uniform vec4 u_lights[2];    // x, y, rayon, intensité (0 : absente)
uniform vec3 u_lightColors[2];
uniform vec2 u_flicker;
uniform float u_flare;

uniform vec3 u_fog;          // épaisseur, hauteur, vitesse
uniform vec3 u_fogColor;
uniform float u_wind;
uniform float u_gust;

uniform vec4 u_pa;           // densité, taille, errance, scintillement
uniform vec4 u_pb;           // dérive x, dérive y, éclat, dans la lumière seulement
uniform vec3 u_pcolor;

uniform vec4 u_ripples[4];   // x, y, âge, force
uniform float u_rippleLife;
uniform float u_hurt;
uniform float u_rage;
uniform float u_bolt;
uniform vec4 u_flash;        // couleur, force
uniform vec3 u_hurtColor;
uniform vec3 u_table;

out vec4 outColor;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash12(i);
  float b = hash12(i + vec2(1.0, 0.0));
  float c = hash12(i + vec2(0.0, 1.0));
  float d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(17.1, 9.2);
    a *= 0.5;
  }
  return v;
}

// Proximité : 0 au fond (centre de l'écran à la hauteur du point de fuite, ciel et lumière), 1 devant (bords,
// silhouettes noires). Radiale autour du centre de l'écran et non du point de fuite, souvent décalé : les mouvements de
// caméra restent symétriques. La luminance vient d'un niveau flou de l'image : la profondeur varie en douceur.
float nearness(vec2 uv) {
  vec2 d = (uv - vec2(0.5, u_vanish.y)) * vec2(u_frame.w * 0.62, 1.0);
  float radial = smoothstep(0.1, 0.75, length(d));
  float lum = dot(textureLod(u_img, uv, 5.0).rgb, vec3(0.3333));
  return clamp(radial * 1.2 - lum * 1.5 + 0.08, 0.0, 1.0);
}

vec3 particles(vec2 q, float aspect, float lightSum) {
  float acc = 0.0;
  for (int l = 0; l < 2; l++) {
    float fl = float(l);
    float scale = mix(7.0, 13.0, fl);
    float depth = mix(1.0, 0.6, fl);
    vec2 p = vec2(q.x * aspect, q.y) * scale;
    p -= u_pb.xy * u_pclock * scale * 0.2 * depth;
    vec2 cell = floor(p);
    vec2 f = fract(p);
    float h = hash12(cell + fl * 31.7);
    if (h > u_pa.x) continue;
    float ph = h * 61.0;
    vec2 pos = 0.25 + 0.5 * vec2(hash12(cell + 3.1), hash12(cell + 5.7));
    pos += u_pa.z * 0.18 * vec2(sin(u_pclock * 0.9 + ph), cos(u_pclock * 0.7 + ph * 1.3));
    float size = u_pa.y * (0.6 + 0.8 * hash12(cell + 9.2)) * depth;
    float d = length(f - pos);
    float tw = 0.5 + 0.5 * sin(u_time * (1.2 + h * 2.5) + ph);
    acc += (1.0 - smoothstep(size * 0.45, size, d)) * mix(1.0, tw * tw, u_pa.w) * depth;
  }
  float lit = mix(1.0, clamp(lightSum * 2.2, 0.0, 1.0), u_pb.w);
  return u_pcolor * acc * u_pb.z * lit;
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y) / u_res * u_frame.xy;
  float alpha = 1.0 - smoothstep(u_fade.x, u_fade.y, px.y);
  if (alpha <= 0.001) {
    outColor = vec4(0.0);
    return;
  }
  float aspect = u_frame.w;
  vec2 uv = vec2(px.x / u_frame.x, (px.y - u_imgTop) / u_frame.z);
  // Image descendue (fenêtre très haute) : son haut sort du noir de la table.
  if (u_imgTop > 0.0) alpha *= smoothstep(0.0, 0.18, uv.y);
  vec2 screen = uv;

  // Coup reçu : l'image saute d'une position à l'autre, 40 fois par seconde, le temps du coup.
  float tick = floor(u_time * 40.0);
  uv += (vec2(hash12(vec2(tick, 1.0)), hash12(vec2(tick, 2.0))) - 0.5) * (u_hurt * 0.007 + u_rage * 0.005);

  // Caméra : le cadrage au repos s'agrandit autour du point de fuite ; le travelling, lui, se fait autour du centre de
  // l'écran (arrivée et départ centrés). Travelling et pan déplacent plus le premier plan que le fond.
  float near = nearness(uv);
  vec2 rest = u_vanish + (uv - u_vanish) / u_zoom;
  vec2 center = u_vanish + (vec2(0.5, u_vanish.y) - u_vanish) / u_zoom;
  vec2 q = center + (rest - center) / (1.0 + u_cam.z * (0.3 + near));
  q += u_cam.xy * (0.25 + near);

  // Vent : feuillages et étoffes du haut et des bords ondulent ; une rafale après un coup.
  float gust = 1.0 + u_gust * 1.3;
  float swayMask = (1.0 - smoothstep(0.15, 0.85, q.y)) * (0.35 + near) * u_wind;
  vec2 sway = vec2(
    noise(vec2(q.y * 5.0 + u_time * 0.6 * gust, q.x * 3.0)) - 0.5,
    noise(vec2(q.x * 4.0 - u_time * 0.45 * gust, q.y * 3.0 + 7.0)) - 0.5
  );
  q += sway * vec2(0.004, 0.0025) * swayMask * gust;

  // Ondes des coups et des morts : un anneau qui s'élargit et pousse l'image.
  float ring = 0.0;
  for (int i = 0; i < 4; i++) {
    vec4 r = u_ripples[i];
    if (r.w <= 0.0) continue;
    vec2 d = q - r.xy;
    d.x *= aspect;
    float dist = length(d);
    float t = clamp(r.z / u_rippleLife, 0.0, 1.0);
    float radius = 0.05 + t * 1.25;
    float band = exp(-pow((dist - radius) / (0.03 + 0.06 * t), 2.0));
    float k = band * r.w * (1.0 - t);
    vec2 dir = d / max(dist, 0.001);
    dir.x /= aspect;
    q -= dir * k * 0.009;
    ring += k;
  }

  // Encre décalée quand le héros est touché (repérage d'impression qui glisse).
  vec2 mis = vec2(0.0035, 0.0012) * (u_hurt + u_rage * 0.6);
  vec3 col = vec3(texture(u_img, q + mis).r, texture(u_img, q).g, texture(u_img, q - mis).b) * u_exposure;
  float lum = dot(col, vec3(0.299, 0.587, 0.114));

  // Lumières : halo qui respire ou vacille, avivé par un effet du lieu ou une mort.
  float lightSum = 0.0;
  for (int i = 0; i < 2; i++) {
    vec4 L = u_lights[i];
    if (L.w <= 0.0) continue;
    vec2 d = q - L.xy;
    d.x *= aspect;
    float fi = float(i);
    float flick = (i == 0 ? u_flicker.x : u_flicker.y) > 0.5
      ? 0.78 + 0.22 * noise(vec2(u_time * 7.0, fi * 13.0)) + 0.1 * noise(vec2(u_time * 23.0, fi))
      : 0.9 + 0.1 * sin(u_time * 0.8 + fi * 2.0);
    float halo = exp(-dot(d, d) / (L.z * L.z)) * L.w * flick * (1.0 + u_flare * 1.6);
    lightSum += halo;
    col += u_lightColors[i] * halo * (0.12 + lum * 0.5);
  }
  col += mix(vec3(1.0), u_flash.rgb, 0.6) * ring * (0.012 + lum * 0.25);

  // Brume : deux nappes qui glissent en sens contraire ; l'onde d'une mort l'écarte.
  vec2 fq = vec2(q.x * aspect, q.y) * 2.4;
  float drift = u_time * 0.02 * u_fog.z;
  float f1 = fbm(fq + vec2(drift, drift * 0.15));
  float f2 = fbm(fq * 1.9 + vec2(-drift * 1.6, 3.7));
  float layer = exp(-pow((q.y - u_fog.y) / 0.2, 2.0));
  float fog = smoothstep(0.38, 0.9, f1 * 0.65 + f2 * 0.45) * layer * u_fog.x;
  fog += u_grade.y * 0.55 * smoothstep(0.25, 0.85, f1 + 0.25);
  fog *= 1.0 - clamp(ring * 1.5, 0.0, 0.8);
  col = mix(col, u_fogColor * (0.4 + lightSum * 0.5), clamp(fog, 0.0, 1.0) * 0.4);

  col += particles(q, aspect, lightSum);

  // Élément du coup : la teinte passe sur le lieu ; éclair : tout s'illumine un instant.
  col = mix(col, col * (0.65 + u_flash.rgb * 0.75) + u_flash.rgb * 0.04, u_flash.a);
  col = col * (1.0 + u_bolt * 1.6) + u_fogColor * u_bolt * 0.05;

  // Héros touché : le lieu s'assombrit, une teinte rouge monte de son coin (bas gauche).
  float corner = 1.0 - smoothstep(0.2, 1.4, length(vec2(screen.x * aspect, screen.y) - vec2(0.0, 1.0)));
  float hurtTint = clamp(u_hurt * (0.35 + 0.65 * corner) + u_rage * 0.6, 0.0, 1.0);
  col = mix(col, col * u_hurtColor * 1.2 + u_hurtColor * 0.04, hurtTint * 0.5);
  col *= 1.0 - u_hurt * 0.12;

  // Le haut s'assombrit un peu sous le nom du lieu et la barre globale.
  col *= mix(0.82, 1.0, smoothstep(0.0, 0.14, screen.y));

  // Hors de l'image (caméra en retrait à l'arrivée, secousse au bord) : le noir de la table, jamais un bord étiré.
  vec2 inside = smoothstep(vec2(-0.01), vec2(0.035), q) * smoothstep(vec2(-0.01), vec2(0.035), 1.0 - q);
  col *= inside.x * mix(1.0, inside.y, step(q.y, 0.5));

  // Grain fixe, désaturation et rougeur (défaite), luminosité (arrivée, départ).
  col += (hash12(floor(px) + 0.5) - 0.5) * 0.045;
  float luma = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(col, vec3(luma), u_grade.z);
  col = mix(col, col * u_hurtColor * 1.3, u_grade.w);
  col = clamp(col * u_grade.x, 0.0, 1.0);

  // L'encre posée sur la table : les noirs prennent sa couleur, la bande se fond dans la table au fondu.
  col = u_table + col * (1.0 - u_table);
  outColor = vec4(col * alpha, alpha);
}
`
