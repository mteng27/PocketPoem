import AppKit
import WebKit

extension PocketApp {
    // On-demand smoke checks use the running app and never write user drafts.
    func checkApp() async {
        let dest=URL(fileURLWithPath: CommandLine.arguments.last!,isDirectory:true)
        var log=""
        let web=surface.web
        func write(_ line:String) {
            log += line+"\n"
            try? log.write(to:dest.appendingPathComponent("result.txt"),atomically:true,encoding:.utf8)
        }
        func require(_ ok:Bool,_ message:String) throws {
            if !ok {throw DraftError(message)}
        }
        func wait(_ ms:UInt64) async {try? await Task.sleep(nanoseconds:ms*1000000)}
        func state() async throws -> [String:Any] {
            try await web.evaluateJavaScript("window.poem.inspect()") as! [String:Any]
        }
        func saveImage(_ name:String) async throws {
            let image=try await web.takeSnapshot(configuration:nil)
            let rep=NSBitmapImageRep(data:image.tiffRepresentation!)!
            try rep.representation(using:.png,properties:[:])!.write(to:dest.appendingPathComponent(name+".png"))
            try require(rep.colorAt(x:0,y:0)?.alphaComponent == 0, "non-transparent web view")
            write("\(name) corner alpha \(rep.colorAt(x:0,y:0)?.alphaComponent ?? -1)")
        }
        do {
            write("window \(panel.windowNumber), desk level \(DesktopPanel.desk.rawValue), view \(web.bounds), KVC \(web.responds(to:NSSelectorFromString("setDrawsBackground:"))) / \(web.responds(to:NSSelectorFromString("_setDrawsBackground:")))")
            await wait(600)
            surface.updateInput(at:NSPoint(x:10,y:12))
            try require(panel.ignoresMouseEvents,"outside click through")
            surface.updateInput(at:NSPoint(x:211,y:107))
            try require(!panel.ignoresMouseEvents,"ring input")
            surface.updateInput(at:NSPoint(x:211,y:211))
            try require(!panel.ignoresMouseEvents,"card input")
            write("outside pass-through, ring & card input OK")
            let hit = { (dx:CGFloat,dy:CGFloat) in
                NSWindow.windowNumber(at: NSPoint(x:self.panel.frame.midX+dx,y:self.panel.frame.midY+dy),belowWindowWithWindowNumber:0) == self.panel.windowNumber
            }
            write("native window geometry • center \(hit(0,0)) • ring \(hit(0,105)) • outside \(hit(-200,190))")
            for i in cards.indices {
                let button=NSMenuItem()
                button.tag=i;selectCard(button)
                await wait(480)
                let s=try await state()
                write("\(i) \(s)")
                try require(s["name"] as? String == cards[i].name && s["count"] as? Int == 16800,"card")
                try await saveImage("card-\(i)")
            }
            var value=cards[5].copy
            value.date="2月29日";value.text="月色如水，\n星河如梦。";value.note="新的一岁，\n尽兴而归。"
            let valid=try value.validated(for:cards[5])
            saveDraft(valid)
            try require(content==valid,"saved content")
            index=1
            try require(content==cards[1].copy,"independent edits")
            index=5
            try require(content==valid,"restore on switch")
            display(content);await wait(250)
            let front=try await state()
            try require(front["day"] as? String=="02-29" && (front["copy"] as? String ?? "").contains("月色如水"),"edit")
            value.date="02-30";try require((try? value.validated(for:cards[5]))==nil,"invalid date")
            func send(_ type:NSEvent.EventType,x:CGFloat,clicks:Int=1){
                let event=NSEvent.mouseEvent(with:type,location:NSPoint(x:x,y:202),modifierFlags:[],timestamp:ProcessInfo.processInfo.systemUptime,windowNumber:panel.windowNumber,context:nil,eventNumber:0,clickCount:clicks,pressure:1)!
                panel.sendEvent(event)
            }
            func number(_ sample:[String:Any],_ key:String) -> Double {
                sample[key] as? Double ?? .nan
            }
            let initial=number(front,"impulse")
            send(.mouseMoved,x:156)
            await wait(16);send(.mouseMoved,x:256)
            await wait(55)
            let hover=try await state()
            try require(number(hover,"impulse")==initial && number(hover,"angle")==0,"hover moved card")
            send(.leftMouseDown,x:206)
            send(.leftMouseDragged,x:209)
            send(.leftMouseUp,x:206)
            await wait(340)
            let click=try await state()
            try require(number(click,"impulse")==initial && number(click,"angle")==0,"tap or jitter triggered shake")
            write("hover, single click and 3pt jitter: no motion")
            send(.leftMouseDown,x:198)
            for x in stride(from:203,through:263,by:5) {
                await wait(35)
                send(.leftMouseDragged,x:CGFloat(x))
            }
            await wait(160)
            let drag=try await state()
            let degrees=abs(number(drag,"angle"))*180/Double.pi
            write("slow drag 65pt: \(degrees) degrees")
            try require((6...10).contains(degrees) && number(drag,"impulse")==initial,"slow tilt")
            for x in stride(from:258,through:198,by:-5) {
                await wait(35)
                send(.leftMouseDragged,x:CGFloat(x))
            }
            send(.leftMouseUp,x:198)
            await wait(410)
            let slow=try await state()
            try require(number(slow,"impulse")==initial,"slow return or release triggered shake")
            send(.leftMouseDown,x:178)
            await wait(25);send(.leftMouseDragged,x:252)
            await wait(20)
            let outbound=try await state()
            try require(number(outbound,"impulse")==initial,"one way drag")
            send(.leftMouseDragged,x:196)
            await wait(45)
            let flick=try await state()
            let strength=abs(number(flick,"kick"))
            try require(number(flick,"impulse")>initial && strength>0 && strength<=0.52 && number(flick,"energy")>0,"left-drag reversal")
            send(.leftMouseDragged,x:178)
            send(.leftMouseUp,x:178)
            await wait(750)
            let released=try await state()
            write("held reversal kick \(strength), final angle \(number(released,"angle"))")
            try require(number(released,"impulse")==number(flick,"impulse") && abs(number(released,"angle"))<0.005,"release bounce")
            send(.leftMouseDown,x:223,clicks:2);send(.leftMouseUp,x:223,clicks:2)
            await wait(1100)
            let back=try await state()
            write("back \(back)")
            try require(back["reverse"] as? Bool==true && (back["copy"] as? String ?? "").contains("尽兴而归"),"flip")
            try await saveImage("reverse")
            // Reproduce covering the tall panel mid-fall, then showing it again.
            run("visible(false)")
            await wait(250)
            run("visible(true)")
            var settled=false
            for _ in 0..<100 {
                await wait(250)
                let sample=try await state()
                if number(sample,"frame")==0 {
                    settled=number(sample,"rest")>=0.65
                    break
                }
            }
            try require(settled,"vertical fall stopped early or did not go idle")
            write("vertical fall finished and went idle after resume")
            try await saveImage("settled")
            shake();await wait(110)
            let stirred=try await state()
            try require((stirred["energy"] as? Double ?? 0)>0.1,"shake")
            saveDraft(cards[index].copy)
            try require(content==cards[index].copy,"reset")
            editPoem()
            await wait(440)
            if let view=editor?.contentView,let rep=view.bitmapImageRepForCachingDisplay(in:view.bounds) {
                view.cacheDisplay(in:view.bounds,to:rep)
                try rep.representation(using:.png,properties:[:])!.write(to:dest.appendingPathComponent("editor.png"))
                write("editor \(view.bounds)")
            }
            editor?.close()
            write("PASS")
        } catch {write("FAIL \(error)")}
        NSApp.terminate(nil)
    }
}
