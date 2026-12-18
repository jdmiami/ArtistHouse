import WidgetKit
import SwiftUI

private let appGroup = "group.com.makeartisthousegreatagain.app"
private let base = URL(string: "https://artist-house-work-exchange.vercel.app")!

private extension Color {
    static let ink = Color(red: 0.043, green: 0.039, blue: 0.071)
    static let box = Color(red: 0.11, green: 0.10, blue: 0.165)
    static let lime = Color(red: 0.776, green: 1.0, blue: 0.239)
    static let pink = Color(red: 1.0, green: 0.31, blue: 0.847)
    static let danger = Color(red: 1.0, green: 0.31, blue: 0.427)
    static let soft = Color(red: 0.604, green: 0.588, blue: 0.702)
    static let text = Color(red: 0.945, green: 0.933, blue: 0.984)
}

struct Snapshot: Codable {
    struct Next: Codable { let id: String; let title: String; let due: String?; let mine: Bool; let late: Bool }
    let house: String
    let name: String
    let minutes: Int
    let target: Int
    let next: Next?
    let beastHp: Int
    let health: Int
    let open: Int
    let at: Double
    var token: String?

    static let sample = Snapshot(house: "Artist House", name: "Sam", minutes: 270, target: 360,
                                 next: .init(id: "x", title: "Fix the dripping kitchen tap", due: nil, mine: true, late: false),
                                 beastHp: 45, health: 82, open: 6, at: 0, token: nil)
}

private func loadSaved() -> Snapshot? {
    guard let raw = UserDefaults(suiteName: appGroup)?.string(forKey: "snapshot"), let d = raw.data(using: .utf8) else { return nil }
    return try? JSONDecoder().decode(Snapshot.self, from: d)
}

/// Asks the server for fresh numbers with the read-only widget token (it can't sign anyone in).
private func fetchFresh(_ old: Snapshot) async -> Snapshot? {
    guard let token = old.token else { return nil }
    var req = URLRequest(url: base.appendingPathComponent("api/widget"), timeoutInterval: 8)
    req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
    guard let (data, res) = try? await URLSession.shared.data(for: req), let http = res as? HTTPURLResponse else { return nil }
    if http.statusCode == 401 {
        UserDefaults(suiteName: appGroup)?.removeObject(forKey: "snapshot")
        return nil
    }
    guard http.statusCode == 200, var fresh = try? JSONDecoder().decode(Snapshot.self, from: data) else { return nil }
    fresh.token = token
    if let enc = try? JSONEncoder().encode(fresh), let s = String(data: enc, encoding: .utf8) {
        UserDefaults(suiteName: appGroup)?.set(s, forKey: "snapshot")
    }
    return fresh
}

struct Entry: TimelineEntry {
    let date: Date
    let snap: Snapshot?
}

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> Entry { Entry(date: .now, snap: .sample) }

    func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) {
        completion(Entry(date: .now, snap: context.isPreview ? .sample : loadSaved()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
        Task {
            var snap = loadSaved()
            if let s = snap, Date().timeIntervalSince1970 * 1000 - s.at > 5 * 60 * 1000 {
                snap = await fetchFresh(s) ?? loadSaved()
            }
            completion(Timeline(entries: [Entry(date: .now, snap: snap)], policy: .after(.now.addingTimeInterval(30 * 60))))
        }
    }
}

private func hours(_ m: Int) -> String {
    m % 60 == 0 ? "\(m / 60)h" : String(format: "%.1fh", Double(m) / 60)
}

struct HouseWidgetView: View {
    @Environment(\.widgetFamily) var family
    let entry: Entry

    var body: some View {
        Group {
            if let s = entry.snap { filled(s) } else { signedOut }
        }
        .containerBackground(for: .widget) { Color.ink }
    }

    var signedOut: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("Artist House").font(.system(size: 13, weight: .bold)).foregroundStyle(Color.pink)
            Spacer(minLength: 0)
            Text("Sign in").font(.system(size: 28, weight: .bold)).foregroundStyle(Color.lime)
            Text("Open the app to see your week").font(.system(size: 13)).foregroundStyle(Color.soft)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .widgetURL(base)
    }

    @ViewBuilder func filled(_ s: Snapshot) -> some View {
        let pct = s.target > 0 ? min(1, Double(s.minutes) / Double(s.target)) : 0
        let met = s.target > 0 && s.minutes >= s.target
        VStack(alignment: .leading, spacing: 6) {
            Text(s.house).font(.system(size: 13, weight: .bold)).foregroundStyle(Color.pink).lineLimit(1)
            HStack(alignment: .firstTextBaseline, spacing: 6) {
                Text(hours(s.minutes)).font(.system(size: 34, weight: .bold)).monospacedDigit().foregroundStyle(Color.lime)
                Text(met ? "week met" : s.target > 0 ? "of \(hours(s.target))" : "this week")
                    .font(.system(size: 13)).foregroundStyle(Color.soft).lineLimit(1)
            }
            ProgressView(value: pct).tint(Color.lime)
                .accessibilityLabel("\(hours(s.minutes)) of \(hours(s.target)) this week")
            if family != .systemSmall {
                nextBox(s)
            } else {
                Spacer(minLength: 0)
            }
            Text(s.beastHp > 0 ? "👾 \(s.beastHp) HP · \(s.health)%" : "👾 asleep · \(s.health)%")
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(s.beastHp > 0 ? Color.danger : Color.lime)
                .lineLimit(1)
                .accessibilityLabel(s.beastHp > 0 ? "Entropy Beast \(s.beastHp) HP, house health \(s.health) percent" : "Entropy Beast asleep, house health \(s.health) percent")
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .widgetURL(URL(string: "artisthouse://go/log"))
    }

    @ViewBuilder func nextBox(_ s: Snapshot) -> some View {
        let n = s.next
        Link(destination: n.map { base.appendingPathComponent("quests/\($0.id)") } ?? URL(string: "artisthouse://go/quest")!) {
            VStack(alignment: .leading, spacing: 2) {
                Text(n == nil ? "Next quest" : n!.late ? "Overdue" : n!.mine ? "Your next quest" : "Up for grabs")
                    .font(.system(size: 12)).foregroundStyle(n?.late == true ? Color.danger : Color.soft)
                Text(n?.title ?? "All clear. Post one?")
                    .font(.system(size: 15, weight: .bold)).foregroundStyle(Color.text).lineLimit(2)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
            .padding(.horizontal, 12).padding(.vertical, 8)
            .background(Color.box, in: RoundedRectangle(cornerRadius: 14))
        }
    }
}

struct HouseWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "HouseWidget", provider: Provider()) { entry in
            HouseWidgetView(entry: entry)
        }
        .configurationDisplayName("Artist House")
        .description("Your hours this week, your next quest and the Entropy Beast.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}

@main
struct HouseWidgetBundle: WidgetBundle {
    var body: some Widget {
        HouseWidget()
        WorkTimerLiveActivity()
    }
}
