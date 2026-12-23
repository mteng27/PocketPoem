import SwiftUI

struct Inscription: Codable, Equatable {
    var text: String
    var date: String
    var en: String
    var by: String
    var note: String

    func validated(for card: Card) throws -> Inscription {
        func trim(_ str: String) -> String { str.trimmingCharacters(in: .whitespacesAndNewlines) }
        var result = Inscription(text: trim(text), date: trim(date), en: trim(en), by: trim(by), note: trim(note))
        if result.text.isEmpty { throw DraftError("请写一句正面文字") }
        for (title,string,lines,limit) in [("正面",result.text,card.lines,100), ("署名",result.by,1,22), ("外文",result.en,card.englishLines,100), ("背面",result.note,card.tall ? 5 : 3,60)] {
            if string.components(separatedBy: .newlines).count > lines || string.count > limit {
                throw DraftError("\(title)最多 \(lines) 行，共 \(limit) 字")
            }
        }
        if !result.date.isEmpty {
            var date = result.date.precomposedStringWithCompatibilityMapping
                .replacingOccurrences(of: "月", with: "-")
                .replacingOccurrences(of: "/", with: "-")
                .replacingOccurrences(of: ".", with: "-")
            if date.hasSuffix("日") { date.removeLast() }
            if date.count == 4 && date.allSatisfy(\.isNumber) { date.insert("-", at: date.index(date.startIndex, offsetBy: 2)) }
            let pieces = date.split(separator: "-", omittingEmptySubsequences: false)
            let days = [31,29,31,30,31,30,31,31,30,31,30,31]
            guard pieces.count == 2, pieces.allSatisfy({ $0.count <= 2 && $0.allSatisfy(\.isNumber) }),
                  let m = Int(pieces[0]), (1...12).contains(m), let day = Int(pieces[1]), (1...days[m-1]).contains(day)
            else { throw DraftError("请填有效月日，如 03-27，也可以留空") }
            result.date = String(format: "%02d-%02d", m, day)
        }
        return result
    }
}
struct DraftError: Error {
    let message: String
    init(_ s: String) { message = s }
}
struct Card: Codable {
    let name: String
    let tall: Bool
    let lines: Int
    let englishLines: Int
    let copy: Inscription
}
struct EditPoem: View {
    let card: Card
    @State var draft: Inscription
    let preview: (Inscription,Bool) -> Void
    let save: (Inscription) -> Void
    let cancel: () -> Void
    @FocusState private var focus: String?
    @State private var error = ""

    private func show() {
        do {
            let value = try draft.validated(for:card)
            error = ""
            preview(value,focus == "note")
        } catch let e as DraftError { error = e.message }
        catch { self.error = "请检查文字和日期" }
    }
    var body: some View {
        VStack(alignment:.leading,spacing:16) {
            HStack {
                Text(card.name).font(.system(size:21,weight:.semibold,design:.serif))
                Spacer()
                Text("随身诗").foregroundStyle(.secondary)
            }
            field("正面诗句", "最多 \(card.lines) 行", $draft.text, "text",min(card.lines,4))
            HStack(alignment:.top,spacing:12) {
                field("署名", "", $draft.by, "by", 1)
                field("日期", "月日", $draft.date, "date", 1).frame(width:114)
            }
            field("外文小字", "可留空", $draft.en, "en", card.englishLines)
            field("背面留言", "最多 \(card.tall ? 5 : 3) 行", $draft.note, "note", 3)
            Group {
                if !error.isEmpty { Text(error).foregroundStyle(.red) }
                else if draft.text != card.copy.text && draft.by == card.copy.by && !draft.by.isEmpty {
                    Text("诗句已修改，请核对署名和外文小字。").foregroundStyle(.orange)
                } else { Text("点击背面留言可预览翻面效果。").foregroundStyle(.secondary) }
            }.font(.caption)
            HStack(spacing:10) {
                Button("恢复原稿") { draft = card.copy; focus = "text" }
                Spacer()
                Button("取消",action:cancel).keyboardShortcut(.cancelAction)
                Button("保存") { if let value = try? draft.validated(for:card) {save(value)} }
                    .keyboardShortcut(.defaultAction).disabled(!error.isEmpty)
            }
        }
        .padding(23).frame(width:414).background(Color(nsColor:.windowBackgroundColor))
        .onChange(of:draft) { _,_ in show() }
        .onChange(of:focus) { _,_ in show() }
    }
    private func field(_ label:String,_ hint:String,_ value:Binding<String>,_ id:String,_ lines:Int) -> some View {
        VStack(alignment:.leading,spacing:6) {
            HStack {
                Text(label).fontWeight(.medium)
                Spacer()
                Text(hint).font(.caption).foregroundStyle(.secondary)
            }
            TextField(label,text:value,axis:lines>1 ? .vertical : .horizontal)
                .textFieldStyle(.plain).font(.system(size:id=="text" ? 16 : 14))
                .lineLimit(lines...max(lines,4))
                .focused($focus,equals:id).padding(9)
                .background(.background,in:RoundedRectangle(cornerRadius:7))
                .overlay(RoundedRectangle(cornerRadius:7).stroke(focus==id ? Color.accentColor : Color.secondary.opacity(0.25)))
        }
    }
}
