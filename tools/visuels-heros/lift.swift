// Étape 1 : swift lift.swift source.webp [x y largeur hauteur], lancé dans un dossier de travail. Recadre l'intérieur du
// cadre dessiné (inner.png ; par défaut 36 38 1048 1325 pour une source de 1122 x 1402) et sort le masque Vision du
// sujet (mask-1.png), qui garde souvent la lune avec le héros.
import Foundation
import CoreGraphics
import CoreImage
import ImageIO
import Vision
import UniformTypeIdentifiers

let args = CommandLine.arguments
let url = URL(fileURLWithPath: args[1])
let src = CGImageSourceCreateWithURL(url as CFURL, nil)!
let full = CGImageSourceCreateImageAtIndex(src, 0, nil)!
// Intérieur du cadre dessiné
let r = args.count >= 6 ? args[2...5].map { Double($0)! } : [36, 38, 1048, 1325]
let inner = full.cropping(to: CGRect(x: r[0], y: r[1], width: r[2], height: r[3]))!

func write(_ img: CGImage, _ path: String, _ type: UTType, _ q: Double = 0.9) {
  let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: path) as CFURL, type.identifier as CFString, 1, nil)!
  CGImageDestinationAddImage(dest, img, [kCGImageDestinationLossyCompressionQuality: q] as CFDictionary)
  CGImageDestinationFinalize(dest)
}
write(inner, "inner.png", .png)

let req = VNGenerateForegroundInstanceMaskRequest()
let handler = VNImageRequestHandler(cgImage: inner, options: [:])
try handler.perform([req])
guard let obs = req.results?.first else { print("no subject"); exit(1) }
print("instances:", obs.allInstances.count)
for i in obs.allInstances {
  let m = try obs.generateScaledMaskForImage(forInstances: IndexSet(integer: i), from: handler)
  let ci = CIImage(cvPixelBuffer: m)
  let cg = CIContext().createCGImage(ci, from: ci.extent)!
  write(cg, "mask-\(i).png", .png)
}
let all = try obs.generateMaskedImage(ofInstances: obs.allInstances, from: handler, croppedToInstancesExtent: false)
let ci = CIImage(cvPixelBuffer: all)
let cg = CIContext().createCGImage(ci, from: ci.extent)!
write(cg, "cutout-all.png", .png)
print("ok", cg.width, cg.height)
