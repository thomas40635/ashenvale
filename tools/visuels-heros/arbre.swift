// Arbre de compétences de l'accueil : swift arbre.swift (dans le dossier de travail, après lift.swift pour inner.png).
// Le feuillage crème touche la lune crème sans trait d'encre : l'arbre ne se détoure pas de sa lune. Le visuel est donc
// gardé entier (arbre et lune) et seul le noir devient transparent : l'opacité suit la clarté moyenne locale (7 x 7),
// si bien que le fond noir et la trame grise des montagnes disparaissent et que le crème reste plein. Les bords (feuillage
// coupé par le cadre sur les côtés, racines en bas) s'effacent dans un ovale centré sur l'arbre, dont le bord est rongé
// par un bruit doux pour se perdre comme dans la brume, au lieu d'un dégradé droit.
// Réglages : NOIR (clarté moyenne transparente, 125) et CREME (clarté moyenne opaque, 180), HAUTEUR (px, 1000).
// Sortie : arbre.png, tout l'intérieur du cadre (1048 × 1325 ramené à 1000 px de haut, soit 791 × 1000).
import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

let env = ProcessInfo.processInfo.environment
func num(_ k: String, _ d: Double) -> Double { Double(env[k] ?? "") ?? d }

let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: "inner.png") as CFURL, nil)!
let inner = CGImageSourceCreateImageAtIndex(src, 0, nil)!
let w = inner.width, h = inner.height
var px = [UInt8](repeating: 0, count: w*h*4)
CGContext(data: &px, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w*4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  .draw(inner, in: CGRect(x: 0, y: 0, width: w, height: h))
var L = [Int](repeating: 0, count: w*h)
for i in 0..<(w*h) { L[i] = (Int(px[i*4]) + Int(px[i*4+1]) + Int(px[i*4+2])) / 3 }
func blur(_ a: [Int], _ k: Int) -> [Int] {
  let r = k / 2; var t = [Int](repeating: 0, count: w*h), o = [Int](repeating: 0, count: w*h)
  for y in 0..<h { var acc = 0; for x in 0..<(w+r) { if x < w { acc += a[y*w+x] }; if x >= k { acc -= a[y*w+x-k] }; if x >= r && x-r < w { t[y*w+x-r] = acc / k } } }
  for x in 0..<w { var acc = 0; for y in 0..<(h+r) { if y < h { acc += t[y*w+x] }; if y >= k { acc -= t[(y-k)*w+x] }; if y >= r && y-r < h { o[(y-r)*w+x] = acc / k } } }
  return o
}
let Lb = blur(L, 7)
let lo = num("NOIR", 125), hi = num("CREME", 180)
// Bruit doux (valeur interpolée, deux octaves) pour ronger le bord de l'ovale.
func hash(_ x: Int, _ y: Int) -> Double { var n = UInt32(truncatingIfNeeded: x &* 374761393 &+ y &* 668265263); n = (n ^ (n >> 13)) &* 1274126177; return Double(n & 0xffff) / 65535 }
func value(_ x: Double, _ y: Double) -> Double {
  let xi = Int(floor(x)), yi = Int(floor(y)); var fx = x - floor(x), fy = y - floor(y)
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy)
  let a = hash(xi, yi), b = hash(xi+1, yi), c = hash(xi, yi+1), d = hash(xi+1, yi+1)
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy
}
func noise(_ x: Double, _ y: Double) -> Double { 0.65 * value(x / 150, y / 150) + 0.35 * value(x / 60 + 17, y / 60 + 5) }
let ecx = Double(w) / 2, ecy = Double(h) * 0.45, erx = Double(w) / 2, ery = Double(h) * 0.58
var out = [UInt8](repeating: 0, count: w*h*4)
var minX = w, minY = h, maxX = 0, maxY = 0
for i in 0..<(w*h) {
  let x = i % w, y = i / w
  // clarté moyenne ; la clarté propre du pixel garde net le bord du crème, sans rallumer un à un les points de trame
  let m = max(Double(Lb[i]), min(Double(L[i]) * 0.85, Double(Lb[i]) + 25))
  var a = min(1, max(0, (m - lo) / (hi - lo)))
  a = a * a * (3 - 2 * a)
  let ex = (Double(x) - ecx) / erx, ey = (Double(y) - ecy) / ery
  let e = (ex * ex + ey * ey).squareRoot() + (noise(Double(x), Double(y)) - 0.5) * 0.24
  var fade = min(1, max(0, (1.0 - e) / 0.24))
  fade = fade * fade * (3 - 2 * fade)
  // garde-fou : rien ne touche le bord de l'image
  let border = min(1, min(Double(x), Double(w-1-x), Double(h-1-y)) / 24)
  a *= fade * border
  if a > 0.03 { minX = min(minX, x); maxX = max(maxX, x); minY = min(minY, y); maxY = max(maxY, y) }
  for c in 0..<3 { out[i*4+c] = UInt8(Double(px[i*4+c]) * a) }
  out[i*4+3] = UInt8(a * 255)
}
let ctx = CGContext(data: &out, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w*4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
// Cadrage fixe (tout l'intérieur du cadre) : les nœuds de l'accueil (TREE_KNOTS) restent en place d'un réglage à l'autre.
let crop = ctx.makeImage()!
let nh = Int(num("HAUTEUR", 1000)), nw = Int((Double(crop.width) * Double(nh) / Double(crop.height)).rounded())
let s = CGContext(data: nil, width: nw, height: nh, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
s.interpolationQuality = .high
s.draw(crop, in: CGRect(x: 0, y: 0, width: nw, height: nh))
let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: "arbre.png") as CFURL, UTType.png.identifier as CFString, 1, nil)!
CGImageDestinationAddImage(dest, s.makeImage()!, nil); CGImageDestinationFinalize(dest)
print("cadre", minX, minY, maxX, maxY, "->", nw, nh)
