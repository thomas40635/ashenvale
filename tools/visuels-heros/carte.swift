// Visuel peint d'un ennemi (carte seule, sans silhouette) : swift carte.swift source.webp sortie.jpg [x y w h].
// Garde l'intérieur du cadre crème (par défaut 46 48 1030 1305 pour une source de 1122 x 1402, un peu plus serré que lift.swift pour que les coins arrondis du cadre ne mordent pas) et le
// sort en JPEG de 760 px de large, posé tel quel dans la grande carte de l'ennemi (Portrait).
import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

let a = CommandLine.arguments
let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: a[1]) as CFURL, nil)!
let full = CGImageSourceCreateImageAtIndex(src, 0, nil)!
let r = a.count >= 7 ? a[3...6].map { Double($0)! } : [46, 48, 1030, 1305]
let inner = full.cropping(to: CGRect(x: r[0], y: r[1], width: r[2], height: r[3]))!
let fw = 760, fh = Int((Double(inner.height) * Double(fw) / Double(inner.width)).rounded())
let c = CGContext(data: nil, width: fw, height: fh, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
c.interpolationQuality = .high
c.draw(inner, in: CGRect(x: 0, y: 0, width: fw, height: fh))
let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: a[2]) as CFURL, UTType.jpeg.identifier as CFString, 1, nil)!
CGImageDestinationAddImage(dest, c.makeImage()!, [kCGImageDestinationLossyCompressionQuality: 0.86] as CFDictionary)
print(a[2], fw, fh, CGImageDestinationFinalize(dest))
