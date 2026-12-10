// Étape 2 : swift moon.swift <rayon de fermeture, 6> <x max des graines du bord> <part mini d'un îlot, ex. 0.02>
// <x0> <x1> <y1> (colonnes où le haut de la lune est dégagé, et limite basse de la recherche) [x,y ...].
// Retire la lune du masque Vision (hero-mask.png) : cercle ajusté sur l'arc visible, remplissage du clair depuis son bord,
// graines x,y pour les poches de lune enfermées, puis îlots détachés du héros supprimés (rayons, arbres, mouchetures).
// Contrôle dans debug.png : héros sur fond bleu gris, lune en rouge.
import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

func load(_ p: String) -> CGImage { let s = CGImageSourceCreateWithURL(URL(fileURLWithPath: p) as CFURL, nil)!; return CGImageSourceCreateImageAtIndex(s, 0, nil)! }
func rgba(_ img: CGImage) -> [UInt8] {
  var d = [UInt8](repeating: 0, count: img.width*img.height*4)
  let c = CGContext(data: &d, width: img.width, height: img.height, bitsPerComponent: 8, bytesPerRow: img.width*4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  c.draw(img, in: CGRect(x: 0, y: 0, width: img.width, height: img.height)); return d
}
let inner = load("inner.png"), maskImg = load("mask-1.png")
let w = inner.width, h = inner.height
let px = rgba(inner), mk = rgba(maskImg)
var L = [Int](repeating: 0, count: w*h), V = [Bool](repeating: false, count: w*h)
for i in 0..<(w*h) { L[i] = (Int(px[i*4]) + Int(px[i*4+1]) + Int(px[i*4+2])) / 3; V[i] = mk[i*4] > 127 }
// 1. cercle de la lune, ajusté sur son bord haut dans l'image : pour chaque colonne fitX0..fitX1, premier pixel clair
// (4 de suite) sous le cadre et au-dessus de fitY1 ; deux passes, la seconde sans les points trop loin du cercle.
let fitX0 = Int(CommandLine.arguments[4])!, fitX1 = Int(CommandLine.arguments[5])!, fitY1 = Int(CommandLine.arguments[6])!
var xs: [Double] = [], ys: [Double] = []
for x in stride(from: fitX0, to: fitX1, by: 2) {
  var y = 6
  while y < fitY1 - 4 { if (0..<4).allSatisfy({ L[(y+$0)*w+x] > 150 }) { xs.append(Double(x)); ys.append(Double(y)); break }; y += 1 }
}
func solve(_ m: [[Double]], _ v: [Double]) -> [Double] {
  var a = m, b = v
  for i in 0..<3 { var p = i; for r in i..<3 where abs(a[r][i]) > abs(a[p][i]) { p = r }; a.swapAt(i, p); b.swapAt(i, p)
    for r in 0..<3 where r != i { let f = a[r][i]/a[i][i]; for c in 0..<3 { a[r][c] -= f*a[i][c] }; b[r] -= f*b[i] } }
  return (0..<3).map { b[$0]/a[$0][$0] }
}
func fit(_ xs: [Double], _ ys: [Double]) -> (Double, Double, Double) {
  var sx=0.0, sy=0.0, sxx=0.0, syy=0.0, sxy=0.0, sxz=0.0, syz=0.0, sz=0.0
  for k in 0..<xs.count { let x=xs[k], y=ys[k], z=x*x+y*y; sx+=x; sy+=y; sxx+=x*x; syy+=y*y; sxy+=x*y; sxz+=x*z; syz+=y*z; sz+=z }
  let s = solve([[sxx,sxy,sx],[sxy,syy,sy],[sx,sy,Double(xs.count)]], [sxz,syz,sz])
  let cx = s[0]/2, cy = s[1]/2; return (cx, cy, (s[2] + cx*cx + cy*cy).squareRoot())
}
var (cx, cy, r) = fit(xs, ys)
let near = (0..<xs.count).filter { abs(((xs[$0]-cx)*(xs[$0]-cx) + (ys[$0]-cy)*(ys[$0]-cy)).squareRoot() - r) < 6 }
(cx, cy, r) = fit(near.map { xs[$0] }, near.map { ys[$0] })
print("cercle", Int(cx), Int(cy), Int(r), "points", near.count, "/", xs.count)
// 2. graines : lumineux à r-8, sombre à r+10, sur l'arc du haut seulement (en bas, le héros recouvre souvent le bord)
let seedMaxX = Int(CommandLine.arguments[2])!
let minIsland = Double(CommandLine.arguments[3])!
let light = L.map { $0 > 105 }
// Lune = crème uni : le remplissage ne passe que là où la moyenne locale (7 x 7) reste claire, ce qui l'arrête sur les
// zones tramées du héros (fourrure, cape) qui touchent la lune sans trait noir ; il regagne ensuite 4 px de clair brut.
let smoothMin = Int(ProcessInfo.processInfo.environment["CLAIR_LISSE"] ?? "175")!
var Lb = [Int](repeating: 0, count: w*h)
do {
  var t = [Int](repeating: 0, count: w*h)
  for y in 0..<h { var acc = 0; for x in 0..<(w+3) { if x < w { acc += L[y*w+x] }; if x >= 7 { acc -= L[y*w+x-7] }; if x >= 3 && x-3 < w { t[y*w+x-3] = acc / 7 } } }
  for x in 0..<w { var acc = 0; for y in 0..<(h+3) { if y < h { acc += t[y*w+x] }; if y >= 7 { acc -= t[(y-7)*w+x] }; if y >= 3 && y-3 < h { Lb[(y-3)*w+x] = acc / 7 } } }
}
let flat = (0..<(w*h)).map { light[$0] && Lb[$0] > smoothMin }
var moon = [Bool](repeating: false, count: w*h)
var stack: [Int] = []
for a in 0..<3600 { let t = Double(a) * .pi / 1800
  let ix = Int(cx + (r-8)*cos(t)), iy = Int(cy + (r-8)*sin(t)), ox = Int(cx + (r+10)*cos(t)), oy = Int(cy + (r+10)*sin(t))
  guard ix>=0, iy>=0, ix<w, iy<h, ox>=0, oy>=0, ox<w, oy<h else { continue }
  if ix < seedMaxX && Double(iy) < cy + 0.4 * r && flat[iy*w+ix] && L[oy*w+ox] < 70 { stack.append(iy*w+ix) }
}
for a in CommandLine.arguments.dropFirst(7) { let q = a.split(separator: ",").map { Int($0)! }; stack.append(q[1]*w+q[0]) }
print("graines", stack.count)
let r2 = (r+3)*(r+3)
while let i = stack.popLast() {
  if moon[i] || !flat[i] { continue }
  let x = i % w, y = i / w
  let dx = Double(x)-cx, dy = Double(y)-cy
  if dx*dx+dy*dy > r2 { continue }
  moon[i] = true
  if x>0 { stack.append(i-1) }; if x<w-1 { stack.append(i+1) }; if y>0 { stack.append(i-w) }; if y<h-1 { stack.append(i+w) }
}
for _ in 0..<4 {
  let prev = moon
  for i in 0..<(w*h) where !prev[i] && light[i] {
    let x = i % w, y = i / w
    if (x > 0 && prev[i-1]) || (x < w-1 && prev[i+1]) || (y > 0 && prev[i-w]) || (y < h-1 && prev[i+w]) {
      let dx = Double(x)-cx, dy = Double(y)-cy; if dx*dx+dy*dy <= r2 { moon[i] = true } }
  }
}
// 3. fermeture (comble les mouchetures sombres de la lune)
func dilate(_ m: [Bool], _ rad: Int) -> [Bool] {
  var t = [Bool](repeating: false, count: w*h), o = [Bool](repeating: false, count: w*h)
  for y in 0..<h { var last = -100000; var x = 0
    // horizontal : passe double
    var acc = [Int](repeating: 0, count: w+1); for xx in 0..<w { acc[xx+1] = acc[xx] + (m[y*w+xx] ? 1 : 0) }
    while x < w { let a = max(0, x-rad), b = min(w-1, x+rad); t[y*w+x] = acc[b+1]-acc[a] > 0; x += 1 }; _ = last; last = 0 }
  for x in 0..<w { var acc = [Int](repeating: 0, count: h+1); for yy in 0..<h { acc[yy+1] = acc[yy] + (t[yy*w+x] ? 1 : 0) }
    for y in 0..<h { let a = max(0, y-rad), b = min(h-1, y+rad); o[y*w+x] = acc[b+1]-acc[a] > 0 } }
  return o
}
func erode(_ m: [Bool], _ rad: Int) -> [Bool] { dilate(m.map { !$0 }, rad).map { !$0 } }
let rad = Int(CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "6")!
var closed = erode(dilate(moon, rad), rad)
// limité au disque
for i in 0..<(w*h) { let dx = Double(i%w)-cx, dy = Double(i/w)-cy; if dx*dx+dy*dy > (r+2)*(r+2) { closed[i] = false } }
// liseré : le bord doux du masque Vision dépasse le disque de quelques pixels
let grown = dilate(closed, 6)
for i in 0..<(w*h) { let dx = Double(i%w)-cx, dy = Double(i/w)-cy; let d = (dx*dx+dy*dy).squareRoot(); if d > r-3 && d < r+10 && grown[i] { closed[i] = true } }
// 4. masque du héros = Vision sans la lune, sans les îlots détachés (plus petits que minIsland du plus grand)
var keepMask = [Bool](repeating: false, count: w*h)
for i in 0..<(w*h) { keepMask[i] = V[i] && !closed[i] }
var label = [Int](repeating: -1, count: w*h), sizes: [Int] = []
for s0 in 0..<(w*h) where keepMask[s0] && label[s0] < 0 {
  let id = sizes.count; var n = 0; var st = [s0]; label[s0] = id
  while let i = st.popLast() { n += 1; let x = i % w, y = i / w
    for j in [x>0 ? i-1 : -1, x<w-1 ? i+1 : -1, y>0 ? i-w : -1, y<h-1 ? i+w : -1] where j >= 0 && keepMask[j] && label[j] < 0 { label[j] = id; st.append(j) } }
  sizes.append(n)
}
let biggest = sizes.max() ?? 0
print("îlots", sizes.count, "gardés", sizes.filter { Double($0) >= minIsland * Double(biggest) }.count)
for i in 0..<(w*h) where keepMask[i] && Double(sizes[label[i]]) < minIsland * Double(biggest) { keepMask[i] = false }
// 5. sortie
var out = [UInt8](repeating: 0, count: w*h*4), dbg = [UInt8](repeating: 0, count: w*h*4)
for i in 0..<(w*h) {
  let keep = keepMask[i]
  let a: UInt8 = keep ? 255 : 0
  out[i*4] = a; out[i*4+1] = a; out[i*4+2] = a; out[i*4+3] = 255
  // contrôle : héros sur fond gris, lune en rouge
  if keep { dbg[i*4] = px[i*4]; dbg[i*4+1] = px[i*4+1]; dbg[i*4+2] = px[i*4+2] }
  else if closed[i] { dbg[i*4] = 200; dbg[i*4+1] = 40; dbg[i*4+2] = 40 }
  else { dbg[i*4] = 90; dbg[i*4+1] = 110; dbg[i*4+2] = 130 }
  dbg[i*4+3] = 255
}
func save(_ d: [UInt8], _ p: String) {
  var d = d
  let c = CGContext(data: &d, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w*4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  let img = c.makeImage()!
  let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: p) as CFURL, UTType.png.identifier as CFString, 1, nil)!
  CGImageDestinationAddImage(dest, img, nil); CGImageDestinationFinalize(dest)
}
save(out, "hero-mask.png"); save(dbg, "debug.png")
print("ok")
