import AppKit
import SwiftUI
import WebKit

@main
@MainActor
final class PocketApp: NSObject,NSApplicationDelegate,WKNavigationDelegate,NSWindowDelegate {
    static func main() {
        let app=NSApplication.shared
        let delegate=PocketApp()
        app.delegate=delegate
        app.setActivationPolicy(.accessory)
        withExtendedLifetime(delegate) { app.run() }
    }

    lazy var defaults = testing ? UserDefaults(suiteName:"local.suishenshi.check.\(ProcessInfo.processInfo.processIdentifier)")! : UserDefaults.standard
    let panel=DesktopPanel()
    lazy var surface=Surface(frame:NSRect(origin:.zero,size:panel.frame.size))
    lazy var status=NSStatusBar.system.statusItem(withLength:NSStatusItem.squareLength)
    let cards:[Card] = {
        let path=Bundle.main.url(forResource:"Six",withExtension:"json")!
        return try! JSONDecoder().decode([Card].self,from:Data(contentsOf:path))
    }()
    var index=0
    var ready=false
    var editor:NSWindow?
    var wasBack=false
    var lifted=false
    let testing=CommandLine.arguments.contains("--check")
    var content:Inscription {
        if let data=defaults.data(forKey:"print-\(index)"),
           let copy=try? JSONDecoder().decode(Inscription.self,from:data),
           let clean=try? copy.validated(for:cards[index]) { return clean }
        return cards[index].copy
    }

    func applicationDidFinishLaunching(_ notification:Notification){
        if !testing, cards.indices.contains(defaults.integer(forKey:"card")) { index=defaults.integer(forKey:"card") }
        panel.contentView=surface
        panel.delegate=self
        surface.web.navigationDelegate=self
        surface.perform={ [weak self] cmd in self?.action(cmd) }
        surface.showMenu={ [weak self] event in
            guard let self else {return}
            NSMenu.popUpContextMenu(self.makeMenu(), with:event,for:self.surface)
        }
        surface.didMove={ [weak self] in self?.storePosition() }
        position()
        setupCommands()
        status.button?.image=NSImage(systemSymbolName:"tag",accessibilityDescription:"随身诗")
        status.button?.toolTip="随身诗 · 换款和编辑"
        status.menu=makeMenu()
        load()
    }
    func load(){
        ready=false
        let path=Bundle.main.url(forResource:"Pendant",withExtension:"html")!
        surface.web.loadFileURL(path,allowingReadAccessTo:path)
    }
    func webViewWebContentProcessDidTerminate(_ webView:WKWebView) { load() }
    func webView(_ webView:WKWebView,didFinish navigation:WKNavigation!){
        ready=true
        if testing {panel.level = .floating}
        panel.orderFrontRegardless()
        display(content)
        status.menu=makeMenu()
        if testing { Task { await self.checkApp() } }
        else {surface.watchPointer(panel.occlusionState.contains(.visible))}
    }
    func windowDidChangeOcclusionState(_ notification:Notification){
        guard let win=notification.object as? NSWindow,win===panel,ready else {return}
        let visible=panel.occlusionState.contains(.visible)
        if !testing {surface.watchPointer(visible)}
        run("visible(\(visible))")
    }
    func applicationDidChangeScreenParameters(_ notification:Notification){ position() }
    func applicationShouldHandleReopen(_ sender:NSApplication,hasVisibleWindows flag:Bool) -> Bool {
        if let editor {editor.makeKeyAndOrderFront(nil)}
        else {setLifted(true)}
        return false
    }
    func position(){
        guard let main=NSScreen.main else {return}
        var screen=main
        let rect=main.visibleFrame
        var center=CGPoint(x:rect.minX+211,y:rect.maxY-211)
        if !testing,let stored=defaults.string(forKey:"center") {
            let point=NSPointFromString(stored)
            if let target=NSScreen.screens.first(where:{$0.frame.contains(point)}) {
                center=point;screen=target
            }
        }
        panel.place(center:center,in:screen.visibleFrame)
    }
    func storePosition(){
        if !testing {defaults.set(NSStringFromPoint(.init(x:panel.frame.midX,y:panel.frame.midY)),forKey:"center")}
    }
    func run(_ command:String){
        guard ready else {return}
        surface.web.evaluateJavaScript("window.poem."+command) { _,error in
            if let error { NSLog("随身诗 %@",error.localizedDescription) }
        }
    }
    func action(_ command:String) {
        guard ready else {return}
        if command=="flip()" {
            surface.back.toggle()
            panel.invalidateCursorRects(for:surface)
        }
        run(command)
    }
    func display(_ value:Inscription,back:Bool=false){
        guard let data=try? JSONEncoder().encode(value),let str=String(data:data,encoding:.utf8) else {return}
        surface.tall=cards[index].tall
        surface.back=back
        surface.setAccessibilityLabel(cards[index].name+"，"+value.text)
        panel.invalidateCursorRects(for:surface)
        run("setCard(\(index),\(str),\(back))")
    }
    private func setupCommands(){
        let bar=NSMenu()
        let app=NSMenu()
        bar.addItem(withTitle:"随身诗",action:nil,keyEquivalent:"").submenu=app
        app.addItem(withTitle:"退出随身诗",action:#selector(NSApplication.terminate(_:)),keyEquivalent:"q")
        let edit=NSMenu(title:"编辑")
        bar.addItem(withTitle:"编辑",action:nil,keyEquivalent:"").submenu=edit
        for (name,cmd,key) in [("撤销","undo:","z"),("剪切","cut:","x"),("复制","copy:","c"),("粘贴","paste:","v"),("全选","selectAll:","a")] {
            edit.addItem(withTitle:name,action:NSSelectorFromString(cmd),keyEquivalent:key)
        }
        NSApp.mainMenu=bar
    }
    func makeMenu() -> NSMenu {
        let menu=NSMenu(title:"随身诗")
        menu.autoenablesItems=false
        func button(_ title:String,_ selector:Selector,_ icon:String?=nil) -> NSMenuItem {
            let item=NSMenuItem(title:title,action:selector,keyEquivalent:"")
            item.target=self
            if let icon {item.image=NSImage(systemSymbolName:icon,accessibilityDescription:nil)}
            menu.addItem(item);return item
        }
        if editor != nil {
            _ = button("继续编辑…",#selector(editPoem),"pencil")
        } else if ready {
            _ = button("翻面",#selector(flip),"arrow.triangle.2.circlepath")
            _ = button("晃一晃",#selector(shake),"waveform")
            _ = button("修改文字和日期…",#selector(editPoem),"pencil")
            menu.addItem(.separator())
            let colors=[0xEF9835,0x2555C3,0x91CDEB,0xEEAB9F,0xBBD438,0x163849]
            for (i,card) in cards.enumerated(){
                let item=button(card.name,#selector(selectCard(_:)))
                item.tag=i;item.state=index==i ? .on : .off
                let color=colors[i]
                item.image=NSImage(size:NSSize(width:16,height:16),flipped:false) { _ in
                    NSColor(srgbRed:CGFloat(color>>16)/255,green:CGFloat((color>>8)&255)/255,blue:CGFloat(color&255)/255,alpha:1).setFill()
                    let rect=card.tall ? NSRect(x:3,y:1,width:10,height:14):NSRect(x:1,y:3,width:14,height:10)
                    NSBezierPath(roundedRect:rect,xRadius:2,yRadius:2).fill()
                    return true
                }
            }
            menu.addItem(.separator())
            _ = button(lifted ? "放回桌面":"拿到眼前",#selector(toggleLevel),"macwindow")
        }
        _ = button("退出随身诗",#selector(quitApp),"power")
        return menu
    }
    @objc func flip(){action("flip()")}
    @objc func shake(){action("shake()")}
    @objc func quitApp(){ NSApp.terminate(nil) }
    @objc func toggleLevel(){setLifted(!lifted)}
    func setLifted(_ value:Bool){
        lifted=value
        panel.level=value ? .floating:DesktopPanel.desk
        panel.orderFrontRegardless()
        status.menu=makeMenu()
        run("visible(true)")
    }
    @objc func selectCard(_ sender:NSMenuItem){
        guard editor==nil,cards.indices.contains(sender.tag) else {return}
        index=sender.tag
        if !testing {defaults.set(index,forKey:"card")}
        display(content);status.menu=makeMenu()
    }
    func saveDraft(_ value: Inscription) {
        if value == cards[index].copy { defaults.removeObject(forKey:"print-\(index)") }
        else if let data = try? JSONEncoder().encode(value) {defaults.set(data,forKey:"print-\(index)")}
    }
    @objc func editPoem(){
        NSApp.activate(ignoringOtherApps:true)
        if let editor {editor.makeKeyAndOrderFront(nil);return}
        wasBack=surface.back
        let root=EditPoem(card:cards[index],draft:content,preview:{[weak self] copy,back in
            self?.display(copy,back:back)
        },save:{[weak self] draft in
            guard let self else {return}
            self.saveDraft(draft)
            self.editor?.close()
        },cancel:{[weak self] in self?.editor?.close()})
        let window=NSWindow(contentViewController:NSHostingController(rootView:root))
        window.title="修改文字和日期"
        window.styleMask=[.titled,.closable]
        window.isReleasedWhenClosed=false
        window.level = .floating
        window.delegate=self
        let visible=(panel.screen ?? NSScreen.main)!.visibleFrame
        let size=window.frame.size
        let right=panel.frame.maxX-12
        let x=right+size.width < visible.maxX ? right : panel.frame.minX-size.width+12
        let point=CGPoint(x:max(visible.minX,min(x,visible.maxX-size.width)),y:max(visible.minY,min(visible.maxY-size.height,panel.frame.midY-size.height/2)))
        window.setFrameOrigin(point)
        editor=window
        panel.level = .floating
        panel.orderFrontRegardless()
        surface.editing=true
        status.menu=makeMenu()
        window.makeKeyAndOrderFront(nil)
    }
    func windowWillClose(_ notification:Notification){
        if let window=notification.object as? NSWindow,window===editor {
            editor=nil
            surface.editing=false
            display(content,back:wasBack)
            setLifted(lifted)
        }
    }
}
