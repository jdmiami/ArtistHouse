import ActivityKit
import SwiftUI
import WidgetKit

private let lime = Color(red: 0.776, green: 1.0, blue: 0.239)
private let ink = Color(red: 0.043, green: 0.039, blue: 0.071)
private let soft = Color(red: 0.604, green: 0.588, blue: 0.702)
private let stopURL = URL(string: "artisthouse://go/timer")!

/// Lock Screen + Dynamic Island view of the running work timer. The clock counts by itself; the app only starts and ends it.
struct WorkTimerLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: WorkTimerAttributes.self) { ctx in
            HStack(spacing: 12) {
                Image(systemName: "timer").font(.title2).foregroundStyle(ink)
                    .frame(width: 44, height: 44).background(lime, in: Circle())
                VStack(alignment: .leading, spacing: 2) {
                    Text(ctx.attributes.title).font(.subheadline.weight(.semibold)).foregroundStyle(.white).lineLimit(1)
                    Text("Tap to stop and log").font(.caption).foregroundStyle(soft)
                }
                Spacer(minLength: 8)
                Text(timerInterval: ctx.state.startedAt...Date.distantFuture, countsDown: false)
                    .font(.system(size: 28, weight: .bold, design: .rounded)).monospacedDigit()
                    .foregroundStyle(lime).multilineTextAlignment(.trailing).frame(maxWidth: 120)
            }
            .padding(16)
            .activityBackgroundTint(ink)
            .activitySystemActionForegroundColor(lime)
            .widgetURL(stopURL)
        } dynamicIsland: { ctx in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Image(systemName: "timer").foregroundStyle(lime).font(.title2)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Text(timerInterval: ctx.state.startedAt...Date.distantFuture, countsDown: false)
                        .monospacedDigit().font(.title2.weight(.bold)).foregroundStyle(lime).frame(maxWidth: 110)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    Text(ctx.attributes.title).font(.subheadline).lineLimit(1).foregroundStyle(.white)
                }
            } compactLeading: {
                Image(systemName: "timer").foregroundStyle(lime)
            } compactTrailing: {
                Text(timerInterval: ctx.state.startedAt...Date.distantFuture, countsDown: false)
                    .monospacedDigit().foregroundStyle(lime).frame(maxWidth: 52)
            } minimal: {
                Image(systemName: "timer").foregroundStyle(lime)
            }
            .widgetURL(stopURL)
        }
    }
}
