import AppKit
for scale in 1...2 {
    let rep=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:620*scale,pixelsHigh:370*scale,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
    NSGraphicsContext.current=NSGraphicsContext(bitmapImageRep:rep)!
    let g=NSGraphicsContext.current!.cgContext
    g.scaleBy(x:CGFloat(scale),y:CGFloat(scale))
    let panel=NSRect(x:0,y:0,width:620,height:370)
    NSGradient(starting:NSColor(srgbRed:0.102,green:0.073,blue:0.062,alpha:1),ending:NSColor(srgbRed:0.22,green:0.135,blue:0.064,alpha:1))!.draw(in:panel,angle:-90)
    var seed:UInt64=8881
    func unit()->CGFloat {seed=seed*16807%2147483647; return CGFloat(seed)/2147483647}
    for _ in 0..<18500 {
        let x=unit()*620, radius=0.25+unit()*0.93
        let y=pow(unit(),2.4)*(16+12*cos((x+110)/138)+13*cos(x/91))+pow(unit(),20)*46
        NSColor(srgbRed:1,green:0.49+unit()*0.44,blue:unit()*0.43,alpha:unit()*0.8+0.14).setFill()
        g.fillEllipse(in:NSRect(x:x,y:y,width:radius,height:radius))
    }
    let amber=NSColor(srgbRed:1,green:0.70,blue:0.33,alpha:1)
    func center(_ s:NSString,_ y:CGFloat,_ font:NSFont,_ color:NSColor){
        let attrs:[NSAttributedString.Key:Any]=[.font:font,.foregroundColor:color]
        let size=s.size(withAttributes:attrs)
        s.draw(at:NSPoint(x:(620-size.width)/2,y:y-size.height/2),withAttributes:attrs)
    }
    center("随 身 诗",315,NSFont(name:"Songti SC Black",size:33) ?? NSFont.systemFont(ofSize:33,weight:.bold),amber)
    center("将左侧挂件拖入右侧的「应用程序」文件夹",272,NSFont.systemFont(ofSize:15,weight:.medium),.white)
    center("按住左键来回晃动    ·    双击翻面    ·    右键换款和编辑",60,NSFont.systemFont(ofSize:13),NSColor(white:1,alpha:0.78))
    amber.setStroke()
    let arrow=NSBezierPath()
    arrow.lineWidth=2.3;arrow.lineCapStyle = .round;arrow.lineJoinStyle = .round
    arrow.move(to:NSPoint(x:283,y:184));arrow.line(to:NSPoint(x:337,y:184))
    arrow.move(to:NSPoint(x:326,y:195));arrow.line(to:NSPoint(x:337,y:184));arrow.line(to:NSPoint(x:326,y:173));arrow.stroke()
    NSGraphicsContext.current=nil
    try rep.representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:scale==1 ? "install.png" : "install@2x.png"))
}
