import AppKit
let output = URL(fileURLWithPath:CommandLine.arguments[1])
try FileManager.default.createDirectory(at:output,withIntermediateDirectories:true)
for size in [16,32,128,256,512] {
    for scale in [1,2] {
        let n=size*scale
        let rep=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:n,pixelsHigh:n,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
        NSGraphicsContext.current=NSGraphicsContext(bitmapImageRep:rep)!
        let g=NSGraphicsContext.current!.cgContext
        g.scaleBy(x:CGFloat(n)/1024,y:CGFloat(n)/1024)
        let tile=NSBezierPath(roundedRect:NSRect(x:94,y:94,width:836,height:836),xRadius:192,yRadius:192)
        NSGradient(starting:NSColor(red:0.105,green:0.070,blue:0.055,alpha:1),ending:NSColor(red:0.45,green:0.192,blue:0.01,alpha:1))!.draw(in:tile,angle:-80)
        tile.addClip()
        var seed:UInt64=379
        func unit() -> CGFloat {seed=seed*16807%2147483647;return CGFloat(seed)/2147483647}
        for _ in 0..<10500 {
            let x=unit()*836+94, y=90+pow(unit(),2)*(230+70*cos(x/160))+pow(unit(),32)*410
            let size=unit()*8+1
            NSColor(red:1,green:0.5+unit()*0.43,blue:unit()*0.36,alpha:unit()*0.9+0.1).setFill()
            g.fillEllipse(in:NSRect(x:x,y:y,width:size,height:size))
        }
        let text="诗" as NSString
        let attributes:[NSAttributedString.Key:Any]=[.font:NSFont(name:"Songti SC Black",size:512) ?? NSFont.systemFont(ofSize:492,weight:.bold),.foregroundColor:NSColor(red:1,green:0.68,blue:0.28,alpha:1)]
        let bounds=text.size(withAttributes:attributes)
        text.draw(at:.init(x:(1024-bounds.width)/2,y:570-bounds.height/2),withAttributes:attributes)
        NSGraphicsContext.current=nil
        let name="icon_\(size)x\(size)"+(scale==2 ? "@2x":"")+".png"
        try rep.representation(using:.png,properties:[:])!.write(to:output.appendingPathComponent(name))
    }
}
