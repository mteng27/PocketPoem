import AppKit
import WebKit

final class DesktopPanel: NSPanel {
    static let desk = NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.desktopIconWindow)) + 1)
    override var canBecomeKey: Bool { false }
    override var canBecomeMain: Bool { false }

    init() {
        super.init(contentRect:NSRect(x:0,y:0,width:424,height:424),
                   styleMask:[.borderless,.nonactivatingPanel],backing:.buffered,defer:false)
        title="随身诗"
        isOpaque=false
        backgroundColor = .clear
        hasShadow=false
        isReleasedWhenClosed=false
        hidesOnDeactivate=false
        isFloatingPanel=false
        isMovableByWindowBackground=false
        animationBehavior = .none
        acceptsMouseMovedEvents=true
        collectionBehavior=[.canJoinAllSpaces,.stationary,.ignoresCycle]
        level=Self.desk
    }

    func place(center: CGPoint, in rect: CGRect) {
        // Keep the handle reachable, even if a second monitor was disconnected.
        let x=min(max(center.x,rect.minX+180),rect.maxX-180)
        let y=min(max(center.y,rect.minY+186),rect.maxY-186)
        setFrameOrigin(.init(x:round(x-frame.width/2),y:round(y-frame.height/2)))
    }
}

// A native tracking view keeps secondary clicks out of WebKit's default menu.
// No global event tap or input-monitoring permission is needed.
final class Surface: NSView {
    let web: WKWebView
    var perform: (String)->Void = {_ in}
    var showMenu: (NSEvent)->Void = {_ in}
    var didMove: ()->Void = {}
    var tall=false
    var back=false
    var editing=false
    var presses: CGPoint?
    private var origin: CGPoint?
    private var trace: NSTrackingArea?
    private var cursorTimer: Timer?

    // A composited WKWebView may claim the entire rectangular window even where
    // alpha is zero. Check only the pointer's location relative to this panel.
    func updateInput(at p:CGPoint) {
        guard let window, presses==nil else {return}
        let w:CGFloat=tall ? 192:318
        let h=w*(tall ? 1.438:0.589)
        let x=p.x-bounds.midX
        let y=p.y-bounds.midY-w*(tall ? 0.072:0.061)*(back ? -1:1)
        let a:CGFloat=0.042
        let localX=x*cos(a)-y*sin(a),localY=x*sin(a)+y*cos(a)
        let overCard=abs(localX)<w/2+2 && abs(localY)<h/2+2
        let skip = !overCard && !ring.contains(p)
        if window.ignoresMouseEvents != skip {
            if skip {perform("point('exit',0,0,0)")}
            window.ignoresMouseEvents=skip
        }
    }
    func watchPointer(_ visible:Bool){
        cursorTimer?.invalidate()
        cursorTimer=nil
        guard visible else {return}
        let timer=Timer(timeInterval:1.0/30,repeats:true){ [weak self] _ in
            MainActor.assumeIsolated {
                guard let self,let window=self.window else {return}
                self.updateInput(at:self.convert(window.mouseLocationOutsideOfEventStream,from:nil))
            }
        }
        timer.tolerance=0.004
        RunLoop.main.add(timer,forMode:.common)
        cursorTimer=timer
        timer.fire()
    }
    override var isFlipped: Bool { true }
    override var isOpaque: Bool { false }
    override func hitTest(_ point: NSPoint) -> NSView? { bounds.contains(point) ? self : nil }
    override func acceptsFirstMouse(for event:NSEvent?) -> Bool { true }

    override init(frame:NSRect) {
        let config=WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        web=WKWebView(frame:NSRect(origin:.zero,size:frame.size),configuration:config)
        super.init(frame:frame)
        web.underPageBackgroundColor = .clear
        if web.responds(to:NSSelectorFromString("setDrawsBackground:")) || web.responds(to:NSSelectorFromString("_setDrawsBackground:")) {
            web.setValue(false,forKey:"drawsBackground")
        }
        web.autoresizingMask=[.width,.height]
        addSubview(web)
        setAccessibilityElement(true)
        setAccessibilityRole(.button)
        setAccessibilityHelp("按住左键来回晃动，双击翻面。拖动金属环移动，右键编辑和换款。")
    }
    required init?(coder:NSCoder) { fatalError() }

    private var ring:CGRect {
        let center=bounds.midY + (back ? 1 : -1)*(tall ? 150 : 105)
        return CGRect(x:bounds.midX-32,y:center-25,width:64,height:50)
    }
    override func resetCursorRects(){
        addCursorRect(ring,cursor:.openHand)
    }
    override func updateTrackingAreas(){
        super.updateTrackingAreas()
        if let trace { removeTrackingArea(trace) }
        let area=NSTrackingArea(rect:.zero,options:[.activeAlways,.inVisibleRect,.mouseMoved,.mouseEnteredAndExited],owner:self,userInfo:nil)
        addTrackingArea(area);trace=area
    }
    private func signal(_ kind:String, _ event:NSEvent) {
        let p=convert(event.locationInWindow, from:nil)
        perform("point('\(kind)',\(p.x),\(p.y),\(event.timestamp))")
    }
    override func mouseMoved(with event:NSEvent){
        if !editing { signal("hover",event) }
    }
    override func mouseExited(with event:NSEvent){
        if presses == nil { signal("exit",event) }
    }
    override func mouseDown(with event:NSEvent){
        guard !editing else {return}
        if event.modifierFlags.contains(.control){rightMouseDown(with:event);return}
        let p=convert(event.locationInWindow,from:nil)
        if ring.contains(p){
            origin=window?.frame.origin
            presses=NSEvent.mouseLocation
            NSCursor.closedHand.push()
        } else if event.clickCount%2==0 {
            perform("flip()")
        } else {
            presses=p;signal("begin",event)
        }
    }
    override func mouseDragged(with event:NSEvent){
        guard let presses else { return }
        if let origin, let panel=window as? DesktopPanel {
            let cursor=NSEvent.mouseLocation
            let center=CGPoint(x:origin.x+cursor.x-presses.x+bounds.midX,y:origin.y+cursor.y-presses.y+bounds.midY)
            if let screen=NSScreen.screens.first(where:{$0.frame.contains(cursor)}) ?? panel.screen {
                panel.place(center:center,in:screen.visibleFrame)
            }
        } else {signal("drag",event)}
    }
    override func mouseUp(with event:NSEvent){
        guard presses != nil else {return}
        defer {self.presses=nil;origin=nil}
        if origin != nil {
            NSCursor.pop();didMove()
        } else {
            signal("end",event)
        }
    }
    override func rightMouseDown(with event:NSEvent) {
        showMenu(event)
    }
}
