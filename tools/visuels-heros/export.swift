// Étape 3 : swift export.swift inner.png mask-1.png hero-mask.png <nom>-carte.jpg <nom>-silhouette. Sort la carte (760 px de large) et la silhouette PNG (760 px de haut, bords coupés fondus).
import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers
// usage: export inner.png mask-1.png hero-mask.png out-face out-cutout
let a = CommandLine.arguments
func load(_ p: String) -> CGImage { let s = CGImageSourceCreateWithURL(URL(fileURLWithPath: p) as CFURL, nil)!; return CGImageSourceCreateImageAtIndex(s, 0, nil)! }
func rgba(_ img: CGImage) -> [UInt8] {
  var d = [UInt8](repeating: 0, count: img.width*img.height*4)
  let c = CGContext(data: &d, width: img.width, height: img.height, bitsPerComponent: 8, bytesPerRow: img.width*4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  c.draw(img, in: CGRect(x: 0, y: 0, width: img.width, height: img.height)); return d
}
func scaled(_ img: CGImage, _ nw: Int, _ nh: Int, alpha: Bool) -> CGImage {
  let c = CGContext(data: nil, width: nw, height: nh, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: alpha ? CGImageAlphaInfo.premultipliedLast.rawValue : CGImageAlphaInfo.noneSkipLast.rawValue)!
  c.interpolationQuality = .high
  c.draw(img, in: CGRect(x: 0, y: 0, width: nw, height: nh)); return c.makeImage()!
}
func write(_ img: CGImage, _ path: String, _ type: String, _ q: Double) {
  guard let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: path) as CFURL, type as CFString, 1, nil) else { print("no encoder", type); return }
  CGImageDestinationAddImage(dest, img, [kCGImageDestinationLossyCompressionQuality: q] as CFDictionary)
  print(path, CGImageDestinationFinalize(dest))
}
let inner = load(a[1]); let w = inner.width, h = inner.height
let px = rgba(inner), soft = rgba(load(a[2])), hard = rgba(load(a[3]))
// Carte : l'intérieur du cadre, largeur 760
let fw = 760, fh = Int((Double(h) * Double(fw) / Double(w)).rounded())
write(scaled(inner, fw, fh, alpha: false), a[4], UTType.jpeg.identifier, 0.86)
// Silhouette : alpha = masque Vision (doux) sauf la lune, bord de lune adouci d'un pixel
var keep = [Double](repeating: 0, count: w*h)
for i in 0..<(w*h) { keep[i] = hard[i*4] > 127 ? 1 : 0 }
var feather = keep
for y in 1..<(h-1) { for x in 1..<(w-1) { let i = y*w+x
  var s = 0.0; for dy in -1...1 { for dx in -1...1 { s += keep[i+dy*w+dx] } }; feather[i] = s / 9 } }
var out = [UInt8](repeating: 0, count: w*h*4)
var minX = w, minY = h, maxX = 0, maxY = 0
for i in 0..<(w*h) {
  // les bords coupés par le cadre (côtés et bas) se perdent : fondu sur 90 px
  let fx = Double(i%w), fy = Double(i/w)
  let edge = min(1, min(fx, Double(w-1) - fx) / 90, (Double(h-1) - fy) / 60)
  let al = min(Double(soft[i*4]) / 255, feather[i]) * max(0, edge)
  if al > 0.02 { let x = i%w, y = i/w; minX = min(minX, x); maxX = max(maxX, x); minY = min(minY, y); maxY = max(maxY, y) }
  for c in 0..<3 { out[i*4+c] = UInt8(Double(px[i*4+c]) * al) } // prémultiplié
  out[i*4+3] = UInt8(al * 255)
}
let ctx = CGContext(data: &out, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w*4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
let cut = ctx.makeImage()!.cropping(to: CGRect(x: minX, y: minY, width: maxX-minX+1, height: maxY-minY+1))!
print("bbox", minX, minY, maxX, maxY)
let ch = 760, cw = Int((Double(cut.width) * Double(ch) / Double(cut.height)).rounded())
let small = scaled(cut, cw, ch, alpha: true)
write(small, a[5] + ".png", UTType.png.identifier, 1)
write(small, a[5] + ".webp", "org.webmproject.webp", 0.85)
